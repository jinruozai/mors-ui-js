import { bounded, dragSession, cancelDrag, element, svgNS } from '../core.js'
import { button, select, vectorInput } from '../standard/controls.js'
import { editSession } from '../standard/edit.js'
import { msg } from '../standard/locale.js'

const kinds = ['line', 'bezier', 'step']
const plus = ([x, y], [dx, dy]) => [x + dx, y + dy]
const delta = ([x, y], [a, b]) => [x - a, y - b]
const mid = ([x, y], [a, b]) => [(x + a) / 2, (y + b) / 2]
const point = (p) => [p.x, p.y]
const parts = (points, i) => {
  const a = points[i],
    b = points[i + 1],
    p = point(a),
    q = point(b)
  return [p, plus(p, a.out ?? [(b.x - a.x) / 3, 0]), plus(q, b.in ?? [(a.x - b.x) / 3, 0]), q]
}
// Both the drawing and a host preview consume the same ordered segments.
export function curvePath(points, map = (x, y) => [x, y]) {
  const at = (p) => map(...p).join(' ')
  if (!points.length) return ''
  let d = 'M' + at(point(points[0]))
  for (let i = 0; i < points.length - 1; i++) {
    const [p, u, v, q] = parts(points, i)
    const mode = points[i].segment
    if (mode === 'bezier') d += ' C' + at(u) + ' ' + at(v) + ' ' + at(q)
    else d += (mode === 'step' ? ' L' + at([q[0], p[1]]) : '') + ' L' + at(q)
  }
  return d
}
// Split at t=1/2 with de Casteljau. Relative handles survive subsequent point translations.
function bisect(points, i) {
  const a = points[i],
    b = points[i + 1]
  const [p, u, v, q] = parts(points, i)
  let [x, y] = mid(p, q)
  const n = { x, y, segment: a.segment ?? 'line' }
  if (a.segment === 'step') n.y = p[1]
  if (a.segment === 'bezier') {
    const l = mid(p, u),
      r = mid(v, q),
      c = mid(u, v),
      l2 = mid(l, c),
      r2 = mid(c, r),
      m = mid(l2, r2)
    a.out = delta(l, p)
    b.in = delta(r, q)
    Object.assign(n, { x: m[0], y: m[1], in: delta(l2, m), out: delta(r2, m) })
  }
  points.splice(i + 1, 0, n)
}

export function curveEditor(opt = {}) {
  const { xMin = 0, xMax = 1, yMin = 0, yMax = 1, step = 0.01, grid = 0.05, disabled = false } = opt
  const dx = xMax - xMin,
    dy = yMax - yMin
  if (
    ![xMin, xMax, yMin, yMax, dx, dy, step, grid].every(Number.isFinite) ||
    Math.min(dx, dy, step, grid) <= 0
  )
    throw new RangeError('Invalid curve bounds or spacing')
  function check(points) {
    if (
      !Array.isArray(points) ||
      points.length < 2 ||
      points.some(
        (p) =>
          !p ||
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y) ||
          p.x < xMin ||
          p.x > xMax ||
          p.y < yMin ||
          p.y > yMax ||
          !kinds.includes(p.segment ?? 'line') ||
          ['in', 'out'].some(
            (k) =>
              p[k] != null &&
              (!Array.isArray(p[k]) || p[k].length !== 2 || !p[k].every(Number.isFinite)),
          ),
      )
    )
      throw new RangeError('Invalid curve points')
    for (const p of points)
      for (const key of ['in', 'out']) {
        if (!p[key]) continue
        const [x, y] = plus(point(p), p[key])
        if (
          x < xMin - dx * 1e-12 ||
          x > xMax + dx * 1e-12 ||
          y < yMin - dy * 1e-12 ||
          y > yMax + dy * 1e-12
        )
          throw new RangeError('Tangent outside curve bounds')
      }
    return structuredClone(points)
  }
  const root = element('div', 'morsSpline'),
    plot = element('div', 'morsSplinePlot'),
    tools = element('div', 'morsSplineTools')
  const svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none')
  function path(name) {
    const el = document.createElementNS(svgNS, 'path')
    el.setAttribute('class', name)
    el.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.append(el)
    return el
  }
  const area = path('morsSplineArea'),
    trace = path('morsBezier'),
    guide = path('morsGuide')
  plot.append(svg)
  root.setAttribute('role', 'group')
  root.setAttribute('aria-label', opt.label ?? msg('curve'))
  root.inert = disabled
  let points = check(
    opt.value ?? [
      { x: xMin, y: yMin, segment: 'bezier' },
      { x: xMax, y: yMax },
    ],
  )
  let selected = 0,
    part = 'point',
    snap = !!opt.snap,
    linked = !!opt.linked,
    disposed = false
  const anchors = [],
    handles = {},
    edit = editSession(opt, root)
  const read = () => structuredClone(points)
  const project = (x, y) => [(100 * (x - xMin)) / dx, (100 * (yMax - y)) / dy]
  const unproject = (x, y) => [xMin + x * dx, yMax - y * dy]
  const tool = (key, icon, click, pressed) =>
    button({
      label: msg(key),
      title: msg(key),
      icon,
      iconOnly: !!icon,
      tone: 'plain',
      size: 'compact',
      disabled,
      pressed,
      ...(pressed == null ? { onClick: click } : { onChange: click }),
    })
  function change(action) {
    if (disposed || disabled || edit.active) return
    edit.begin('step', read())
    action()
    paint()
    edit.update(read())
    edit.commit(read())
  }
  function selectPoint(i, k = 'point') {
    selected = i
    part = k
    paint()
  }
  function add(pos) {
    change(() => {
      const i = Math.min(selected, points.length - 2)
      if (pos) points.splice(i + 1, 0, { x: pos[0], y: pos[1], segment: points[i].segment ?? 'line' })
      else bisect(points, i)
      selected = i + 1
      part = 'point'
    })
    anchors[selected]?.focus({ preventScroll: true })
  }
  function remove() {
    if (points.length <= 2) return
    change(() => {
      points.splice(selected, 1)
      selected = Math.min(selected, points.length - 1)
      part = 'point'
    })
    anchors[selected]?.focus({ preventScroll: true })
  }
  const mode = select({
    size: 'compact',
    label: msg('segment'),
    options: kinds.map((value) => ({ value, label: msg(value) })),
    onChange: (v) =>
      change(() => {
        points[selected].segment = v
        part = 'point'
      }),
  })
  const addButton = tool('addPoint', 'add', () => add())
  const deleteButton = tool('deletePoint', 'remove', remove)
  const snapButton = tool(
    'snap',
    'grid',
    (v) => {
      snap = v
      paint()
    },
    snap,
  )
  const linkButton = tool(
    'linkTangents',
    'link',
    (v) => {
      linked = v
    },
    linked,
  )
  tools.append(mode, addButton, deleteButton, snapButton, linkButton)
  const round = (n, min, max, useGrid) =>
    bounded(+(useGrid ? min + Math.round((n - min) / grid) * grid : n).toPrecision(13), min, max)
  const clamp = ([x, y], useGrid) => [round(x, xMin, xMax, useGrid), round(y, yMin, yMax, useGrid)]
  function position(k) {
    const p = points[selected]
    if (k === 'point') return point(p)
    return k === 'in' ? parts(points, selected - 1)[2] : parts(points, selected)[1]
  }
  // Shorten a handle along its own ray. Each preview starts from the gesture
  // snapshot, so a trip to the edge cannot permanently shorten the tangent.
  function reach(p, [x, y]) {
    return Math.min(
      1,
      x ? ((x < 0 ? xMin : xMax) - p.x) / x : 1,
      y ? ((y < 0 ? yMin : yMax) - p.y) / y : 1,
    )
  }
  function write(pair) {
    const p = points[selected]
    if (part === 'point') {
      p.x = pair[0]
      p.y = pair[1]
      const initial = edit.active.initialValue[selected]
      for (const k of ['in', 'out']) {
        if (!initial[k]) continue
        const scale = reach(p, initial[k])
        p[k] = initial[k].map((v) => v * scale)
      }
    } else {
      const diff = delta(pair, point(p))
      if (linked && !linkButton.disabled) {
        const scale = reach(p, [-diff[0], -diff[1]])
        p[part] = diff.map((v) => v * scale)
        p[part === 'in' ? 'out' : 'in'] = p[part].map((v) => -v)
      } else p[part] = diff
    }
  }
  function cancel() {
    if (!edit.active) return
    points = structuredClone(edit.active.initialValue)
    paint()
    edit.cancel()
  }
  const coords = vectorInput({
    value: point(points[0]),
    size: 'compact',
    label: msg('coordinate'),
    step,
    precision: 6,
    disabled,
    bounds: [
      { min: xMin, max: xMax },
      { min: yMin, max: yMax },
    ],
    onChange: (pair, i, event) => {
      if (event.phase === 'cancel') return cancel()
      if (!edit.active) edit.begin(event.source, read())
      // Numeric fields round for display. Preserve the untouched coordinate exactly.
      const next = position(part)
      next[i] = pair[i]
      write(next)
      paint(true)
      edit.update(read())
    },
    onCommit: () => {
      edit.commit(read())
      paint()
    },
  })
  const status = element('span')
  status.setAttribute('aria-live', 'polite')
  const footer = element('div', 'morsSplineFooter')
  footer.append(status, coords)
  root.append(tools, plot, footer)
  function knob(k, index) {
    const node = element('button', 'morsSplinePoint')
    node.type = 'button'
    node.dataset.part = k
    node.disabled = disabled
    const choose = () => {
      if (!edit.active && (part !== k || (index != null && selected !== index)))
        selectPoint(index ?? selected, k)
    }
    node.onclick = choose
    node.onfocus = choose
    node.onpointerdown = (e) => {
      if (disposed || disabled || e.button || !e.isPrimary || edit.active) return
      e.preventDefault()
      node.focus({ preventScroll: true })
      choose()
      const origin = position(k),
        rect = plot.getBoundingClientRect()
      dragSession(node, e, {
        axis: 'xy',
        threshold: 2,
        move: (m) => {
          if (!edit.active) edit.begin('drag', read())
          write(
            clamp(
              [
                origin[0] + (dx * (m.clientX - e.clientX)) / rect.width,
                origin[1] - (dy * (m.clientY - e.clientY)) / rect.height,
              ],
              snap && !m.altKey,
            ),
          )
          paint()
          edit.update(read())
        },
        cancel,
        end: () => edit.commit(read()),
      })
    }
    node.onkeydown = (e) => {
      if (e.isComposing || edit.active) return
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
      if (!dir && !['Delete', 'Backspace', 'Insert'].includes(e.key)) return
      e.preventDefault()
      e.stopPropagation()
      if (part !== k || (index != null && selected !== index)) choose()
      if (!dir) {
        if (e.key === 'Insert') add()
        else if (k === 'point') remove()
        return
      }
      const amount = (snap && !e.altKey ? grid : step) * (e.shiftKey ? 10 : 1)
      const base = position(k),
        next = clamp(
          plus(
            base,
            dir.map((v) => v * amount),
          ),
          snap && !e.altKey,
        )
      change(() => write(next.map((v, i) => (dir[i] ? v : base[i]))))
    }
    plot.append(node)
    return node
  }
  handles.in = knob('in')
  handles.out = knob('out')
  plot.ondblclick = (e) => {
    if (e.target.closest('button') || disabled) return
    const r = plot.getBoundingClientRect()
    add(
      clamp(
        unproject((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height),
        snap && !e.altKey,
      ),
    )
  }
  function place(node, p, label, active) {
    const [x, y] = project(...p)
    node.style.left = x + '%'
    node.style.top = y + '%'
    node.setAttribute('aria-label', label + ' · ' + p.map((n) => +n.toFixed(5)).join(', '))
    node.setAttribute('aria-pressed', active)
  }
  function paint(typing = false) {
    const d = curvePath(points, project)
    trace.setAttribute('d', d)
    area.setAttribute(
      'd',
      d +
        ' L' +
        project(...point(points.at(-1)))[0] +
        ' 100 L' +
        project(...point(points[0]))[0] +
        ' 100 Z',
    )
    while (anchors.length > points.length) anchors.pop().remove()
    points.forEach((p, i) => {
      anchors[i] ??= knob('point', i)
      place(anchors[i], point(p), msg('point') + ' ' + (i + 1), selected === i && part === 'point')
    })
    const p = points[selected],
      base = project(p.x, p.y).join(' ')
    const canIn = points[selected - 1]?.segment === 'bezier',
      canOut = selected < points.length - 1 && p.segment === 'bezier'
    let lines = ''
    for (const k of ['in', 'out']) {
      const handle = handles[k]
      handle.hidden = !(k === 'in' ? canIn : canOut)
      if (!handle.hidden) {
        const tip = position(k)
        place(handle, tip, msg(k === 'in' ? 'incoming' : 'outgoing'), part === k)
        lines += 'M' + base + ' L' + project(...tip).join(' ')
      }
    }
    guide.setAttribute('d', lines)
    mode.disabled = disabled || selected === points.length - 1
    mode.setValue(p.segment ?? 'line')
    deleteButton.disabled = disabled || points.length <= 2
    linkButton.disabled = disabled || !canIn || !canOut
    status.textContent =
      part === 'point'
        ? msg('point') + ' ' + (selected + 1)
        : msg(part === 'in' ? 'incoming' : 'outgoing')
    if (!typing) coords.setValue(position(part))
    plot.style.backgroundSize = snap
      ? Math.max(2, (100 * grid) / dx) + '% ' + Math.max(2, (100 * grid) / dy) + '%'
      : '10% 10%'
  }
  function cancelEdit() {
    for (const node of [...anchors, handles.in, handles.out]) cancelDrag(node)
    coords.cancelEdit()
    cancel()
  }
  paint()
  return Object.assign(root, {
    getValue: read,
    getSelection: () => selected,
    getOptions: () => ({ snap, linked }),
    selectPoint(index) {
      if (!Number.isInteger(index) || index < 0 || index >= points.length)
        throw new RangeError('Invalid point index')
      cancelEdit()
      selectPoint(index)
    },
    setValue(value) {
      const next = check(value)
      cancelEdit()
      points = next
      part = 'point'
      selected = Math.min(selected, points.length - 1)
      paint()
    },
    cancelEdit,
    destroy() {
      if (disposed) return
      cancelEdit()
      disposed = true
      coords.destroy()
      root.inert = true
    },
  })
}
