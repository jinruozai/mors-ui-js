import { element, size, layout, cancelDrag, dragSession, svgNS, bounded, scaleFor } from '../core.js'
import { button, numberInput, input, slider } from '../standard/controls.js'
function anchorPicker(opt = {}) {
  const labels = ['左上', '顶部居中', '右上', '左侧居中', '中心', '右侧居中', '左下', '底部居中', '右下']
  let selected = opt.value ?? 4
  const buttons = labels.map((label, i) => {
    const b = size(element('button'), { label, title: label, disabled: opt.disabled })
    b.type = 'button'
    b.setAttribute('aria-pressed', i === selected)
    b.addEventListener('click', () => {
      buttons[selected].setAttribute('aria-pressed', 'false')
      selected = i
      b.setAttribute('aria-pressed', 'true')
      opt.onChange?.(i, [(i % 3) / 2, Math.floor(i / 3) / 2])
    })
    b.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]
      if (!d) return
      e.preventDefault()
      const next = buttons[(i + d + 9) % 9]
      next.focus()
      next.click()
    })
    return b
  })
  const el = layout('morsAnchors', buttons, { label: opt.label || '锚点' })
  return Object.assign(el, {
    getValue: () => selected,
    setValue(index) {
      if (!buttons[index]) return
      buttons[selected].setAttribute('aria-pressed', 'false')
      selected = index
      buttons[selected].setAttribute('aria-pressed', 'true')
    },
  })
}
function curveInput(opt = {}) {
  const { xMin = 0, xMax = 1, yMin = 0, yMax = 1 } = opt
  const dx = xMax - xMin,
    dy = yMax - yMin
  if (!(dx > 0 && dy > 0)) throw new RangeError('Invalid curve range')
  const presets = opt.presets || {
    线性: [0, 0, 1, 1],
    缓入: [0.42, 0, 1, 1],
    缓出: [0, 0, 0.58, 1],
    平滑: [0.42, 0, 0.58, 1],
  }
  let c = [...(opt.value || [0.36, 0.04, 0.65, 0.96])]
  const graph = element('div', 'morsGraph'),
    svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none')
  const paths = ['morsGuide', 'morsBezier'].map((cls) => {
    const path = document.createElementNS(svgNS, 'path')
    path.setAttribute('class', cls)
    path.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.append(path)
    return path
  })
  const handles = [0, 2].map((j, i) => {
    const node = size(element('button', 'morsPoint'), {
      label: '控制点 ' + (i + 1),
      disabled: opt.disabled,
    })
    node.type = 'button'
    node.addEventListener('pointerdown', (e) => {
      if (e.button || !e.isPrimary) return
      e.preventDefault()
      node.focus({ preventScroll: true })
      const rect = graph.getBoundingClientRect(),
        start = c.slice()
      dragSession(node, e, {
        axis: 'xy',
        threshold: 1,
        move(event) {
          move(
            start[j] + (dx * (event.clientX - e.clientX)) / rect.width,
            start[j + 1] - (dy * (event.clientY - e.clientY)) / rect.height,
          )
        },
        end: commit,
        cancel() {
          c = start
          change()
          opt.onCancel?.()
        },
      })
    })
    function move(x, y) {
      c[j] = bounded(+x.toFixed(2), xMin, xMax)
      c[j + 1] = bounded(+y.toFixed(2), yMin, yMax)
      change()
    }
    node.addEventListener('keydown', (e) => {
      const d = e.shiftKey ? 0.1 : 0.01
      const diff = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[e.key]
      if (diff) {
        e.preventDefault()
        move(c[j] + diff[0], c[j + 1] + diff[1])
        commit()
      }
    })
    return node
  })
  const choices = Object.entries(presets).map(([label, v]) =>
    button({
      label,
      tone: 'quiet',
      size: 'compact',
      disabled: opt.disabled,
      onClick() {
        c = v.slice()
        change()
        commit()
      },
    }),
  )
  function paint() {
    const points = handles.map((handle, i) => {
      const x = ((c[i * 2] - xMin) * 100) / dx,
        y = 100 - ((c[i * 2 + 1] - yMin) * 100) / dy
      handle.style.left = x + '%'
      handle.style.top = y + '%'
      handle.title = c.slice(i * 2, i * 2 + 2).join(', ')
      handle.setAttribute('aria-label', '控制点 ' + (i + 1) + ' · ' + handle.title)
      return x + ',' + y
    })
    const start = [(-100 * xMin) / dx, (100 * yMax) / dy].join(','),
      end = [(100 * (1 - xMin)) / dx, (100 * (yMax - 1)) / dy].join(',')
    paths[0].setAttribute('d', 'M' + start + 'L' + points[0] + 'M' + end + 'L' + points[1])
    paths[1].setAttribute('d', 'M' + start + 'C' + points.join(' ') + ' ' + end)
    Object.values(presets).forEach((v, i) =>
      choices[i].setAttribute(
        'aria-pressed',
        c.every((x, k) => v[k] === x),
      ),
    )
  }
  function change() {
    paint()
    opt.onChange?.(c.slice())
  }
  function commit() {
    opt.onCommit?.(c.slice())
  }
  graph.append(svg, ...handles)
  paint()
  const control = layout('morsCurve', [graph, layout('stack', choices, { gap: 1 })], {
    label: opt.label || '缓动曲线',
    gap: 18,
  })
  const cancelEdit = () => handles.forEach(cancelDrag)
  return Object.assign(control, {
    cancelEdit,
    destroy: cancelEdit,
    setValue(v) {
      c = [...v]
      paint()
    },
    getValue: () => c.slice(),
  })
}
function gradientInput(opt = {}) {
  const initial = opt.value?.stops
  const alpha = opt.alpha ?? initial?.some((s) => s.color.length === 9)
  const normalize = (s) => ({
    pos: bounded(s.pos, 0, 1),
    color: alpha ? s.color.slice(0, 9).padEnd(9, 'f') : s.color.slice(0, 7),
  })
  let stops = (
    initial?.length >= 2
      ? initial
      : [
          { pos: 0, color: '#71e1ec' },
          { pos: 0.47, color: '#a08aff' },
          { pos: 1, color: '#ffbad6' },
        ]
  )
    .map(normalize)
    .sort((a, b) => a.pos - b.pos)
  let active = stops[Math.floor(stops.length / 2)]
  const track = element('div', 'morsGradient'),
    picker = input({ label: '色标颜色', type: 'color', size: 'compact', disabled: opt.disabled })
  const hex = element('output')
  const settings = { tone: 'quiet', size: 'compact', iconOnly: true, disabled: opt.disabled }
  const del = button({ ...settings, icon: 'remove', label: '删除色标', onClick: remove })
  const plus = button({
    ...settings,
    icon: 'add',
    label: '添加色标',
    onClick: () => {
      const edges = [0, ...stops.map((s) => s.pos), 1]
      const gaps = edges.slice(1).map((p, i) => p - edges[i]),
        i = gaps.indexOf(Math.max(...gaps))
      add(edges[i] + gaps[i] / 2)
    },
  })
  const position = numberInput({
    label: '色标位置',
    min: 0,
    max: 100,
    suffix: '%',
    size: 'compact',
    disabled: opt.disabled,
    onChange: (n) => {
      active.pos = bounded(n / 100, 0, 1)
      change(false)
    },
    onCommit: commit,
    onCancel: opt.onCancel,
  })

  const row = layout('morsColorTools', [picker, hex, position, plus, del], { gap: 4 })
  const fade =
    alpha &&
    slider({
      size: 'compact',
      label: '色标透明度',
      disabled: opt.disabled,
      min: 0,
      max: 255,
      unit: '',
      onChange(n) {
        active.color = active.color.slice(0, 7) + n.toString(16).padStart(2, '0')
        change()
      },
      onCommit: commit,
      onCancel: opt.onCancel,
    })
  const snapshot = () => ({ stops: stops.map(({ pos, color }) => ({ pos, color })) })
  function paint(sync = true) {
    stops.sort((a, b) => a.pos - b.pos)
    track.style.backgroundImage =
      'linear-gradient(90deg,' + stops.map((s) => s.color + ' ' + s.pos * 100 + '%').join(',') + ')'
    stops.forEach((s) => {
      s.node.style.left = s.pos * 100 + '%'
      s.node.style.backgroundColor = s.color
      s.node.setAttribute('aria-pressed', s === active)
      s.node.setAttribute('aria-label', s.color + ' · ' + Math.round(s.pos * 100) + '%')
    })
    if (sync) position.setValue(Math.round(active.pos * 100))
    if (picker.value !== active.color.slice(0, 7)) picker.value = active.color.slice(0, 7)
    if (fade) fade.setValue(parseInt(active.color.slice(7), 16))
    hex.textContent = active.color.toUpperCase()
    del.disabled = !!opt.disabled || stops.length <= 2
    plus.disabled = !!opt.disabled || stops.length >= (opt.max ?? 12)
  }
  function change(sync = true) {
    paint(sync)
    opt.onChange?.(snapshot())
  }
  function commit() {
    opt.onCommit?.(snapshot())
  }
  function remove() {
    if (del.disabled) return
    const i = stops.indexOf(active)
    active.node.remove()
    stops.splice(i, 1)
    active = stops[Math.min(i, stops.length - 1)]
    change()
    commit()
  }
  function add(pos) {
    if (plus.disabled) return
    const a = stops.filter((s) => s.pos <= pos).at(-1) || stops[0],
      b = stops.find((s) => s.pos > pos) || stops.at(-1)
    const f = bounded((pos - a.pos) / (b.pos - a.pos || 1), 0, 1)
    const channel = (s, i) => parseInt(s.color.slice(i, i + 2), 16)
    const color =
      '#' +
      (alpha ? [1, 3, 5, 7] : [1, 3, 5])
        .map((i) =>
          Math.round(channel(a, i) * (1 - f) + channel(b, i) * f)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    active = { pos: Math.round(pos * 100) / 100, color }
    stops.push(active)
    mount(active)
    change()
    commit()
  }
  function mount(s) {
    const node = (s.node = size(element('button', 'morsPoint'), { disabled: opt.disabled }))
    node.type = 'button'
    track.append(node)
    node.addEventListener('focus', () => {
      active = s
      paint()
    })
    node.addEventListener('pointerdown', (e) => {
      if (e.button || !e.isPrimary) return
      e.preventDefault()
      node.focus({ preventScroll: true })
      active = s
      paint()
      const start = s.pos,
        width = track.getBoundingClientRect().width
      dragSession(node, e, {
        threshold: 2,
        move(event) {
          s.pos = bounded(Math.round((start + (event.clientX - e.clientX) / width) * 100) / 100, 0, 1)
          change()
        },
        end: commit,
        cancel() {
          s.pos = start
          change()
          opt.onCancel?.()
        },
      })
    })
    node.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        remove()
        active.node.focus()
        return
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        s.pos = bounded(
          Math.round(s.pos * 100 + (e.key === 'ArrowLeft' ? -1 : 1) * scaleFor(e)) / 100,
          0,
          1,
        )
        change()
        commit()
      }
    })
  }
  track.addEventListener('click', (e) => {
    if (e.target !== track || opt.disabled) return
    const rect = track.getBoundingClientRect()
    add(bounded((e.clientX - rect.left) / rect.width, 0, 1))
  })
  picker.addEventListener('input', () => {
    active.color = picker.value + active.color.slice(7)
    change()
  })
  picker.addEventListener('change', commit)
  stops.forEach(mount)
  paint()
  const el = layout(
    'stack morsGradientInput',
    [track, fade ? layout('stack', [row, fade], { gap: 4 }) : row],
    { label: opt.label || '渐变', gap: 26 },
  )
  return Object.assign(el, {
    cancelEdit() {
      for (const s of stops) cancelDrag(s.node)
      position.cancelEdit()
      fade?.cancelEdit()
    },
    destroy() {
      for (const s of stops) cancelDrag(s.node)
      position.destroy()
      fade?.destroy()
    },
    getValue: snapshot,
    setValue(next) {
      if (next.stops.length < 2) return
      track.replaceChildren()
      stops = next.stops.map(normalize)
      active = stops[0]
      stops.forEach(mount)
      paint()
    },
  })
}

export { anchorPicker, curveInput, gradientInput }
