import { element, bounded, dragSession, cancelDrag } from '../core.js'
import { button } from '../standard/controls.js'
import { split, tabs } from '../standard/composition.js'
import { menu } from '../standard/overlay.js'
import { msg } from '../standard/locale.js'

const leaf = (tabs, active = tabs[0]) => ({ tabs, active })
const groups = (node) => (node.tabs ? [node] : [...groups(node.first), ...groups(node.second)])
function replace(node, target, next) {
  if (node === target) return next
  if (node.tabs) return node.tabs.length ? node : null
  const first = replace(node.first, target, next),
    second = replace(node.second, target, next)
  return first && second ? { ...node, first, second } : first || second
}
const branch = (first, second, axis, ratio) => ({ first, second, axis, ratio })
function fromPair(pair, vertical) {
  const [a, b] = pair.groups.map((ids, i) => leaf(ids, pair.active[i] ?? ids[0]))
  return !a.tabs.length ? b : !b.tabs.length ? a : branch(a, b, vertical ? 'y' : 'x', pair.ratio)
}
function validate(layout, panes, vertical) {
  const seen = new Set(),
    nodes = new Set()
  function invalid() {
    throw new TypeError('Invalid dock layout')
  }
  function claim(id) {
    if (!panes.has(id) || seen.has(id)) invalid()
    seen.add(id)
  }
  function check(node) {
    if (!node || nodes.has(node) || nodes.size >= 2 * panes.size - 1) invalid()
    nodes.add(node)
    if (Array.isArray(node.tabs)) {
      if (
        node.axis ||
        node.first ||
        node.second ||
        !node.tabs.length ||
        !node.tabs.includes(node.active)
      )
        invalid()
      node.tabs.forEach(claim)
      return
    }
    if (
      node.tabs != null ||
      !['x', 'y'].includes(node.axis) ||
      !Number.isFinite(node.ratio) ||
      node.ratio < 12 ||
      node.ratio > 88
    )
      invalid()
    check(node.first)
    check(node.second)
  }
  let state = structuredClone(layout)
  if (state?.groups) {
    if (
      !Array.isArray(state.groups) ||
      state.groups.length !== 2 ||
      !state.groups.every(Array.isArray) ||
      !Array.isArray(state.active) ||
      !Number.isFinite(state.ratio) ||
      state.ratio < 12 ||
      state.ratio > 88
    )
      invalid()
    state = { root: fromPair(state, vertical), floating: [] }
  }
  if (!state?.root || !Array.isArray(state.floating)) invalid()
  check(state.root)
  for (const f of state.floating) {
    if (!f || ![f.x, f.y, f.width, f.height].every(Number.isFinite) || f.width <= 0 || f.height <= 0)
      invalid()
    claim(f.id)
  }
  if (seen.size !== panes.size) invalid()
  return state
}
const positions = ['left', 'right', 'top', 'bottom']
function zone(e, area) {
  const r = area.getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width,
    y = (e.clientY - r.top) / r.height
  const d = [x, 1 - x, y, 1 - y],
    min = Math.min(...d)
  return min < 0.22 ? positions[d.indexOf(min)] : 'center'
}
export function dockLayout({
  panes,
  value = 40,
  vertical = false,
  onChange,
  layout,
  label = msg('dock'),
}) {
  const el = element('div', 'morsDock')
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', label)
  const byId = new Map(panes.map((p) => [p.id, p]))
  if (
    !panes.length ||
    byId.size !== panes.length ||
    panes.some((p) => typeof p.id !== 'string' || !p.id)
  )
    throw new TypeError('Missing or duplicate pane ID')
  const pair = { groups: [[], []], active: [], ratio: bounded(value, 12, 88) }
  for (const p of panes) pair.groups[p.side === 1 ? 1 : 0].push(p.id)
  let state = validate(layout ?? pair, byId, vertical)
  let drag,
    highlight,
    popup,
    disposed = false
  const views = [],
    floating = new Map()
  const snapshot = () => structuredClone(state)
  const publish = () => onChange?.(snapshot())
  const find = (id) => groups(state.root).find((n) => n.tabs.includes(id))
  const title = (id) => byId.get(id).label
  function focus(id) {
    const group = find(id)
    const node =
      floating.get(id)?.header ??
      views.find((v) => v.group === group)?.strip?.querySelector('[role=tab][aria-selected=true]')
    node?.focus({ preventScroll: true })
  }
  function clearDrop() {
    if (highlight) delete highlight.dataset.drop
    highlight = null
  }
  function cancelEdit() {
    popup?.close(false)
    clearDrop()
    drag = null
    for (const v of views) v.control.cancelEdit()
    for (const [id, { header, grip }] of floating) {
      cancelDrag(header)
      cancelDrag(grip)
      byId.get(id).content.cancelEdit?.()
    }
  }
  function release() {
    cancelEdit()
    for (const v of views) v.control.destroy()
    views.length = 0
    floating.clear()
  }
  function detach(id) {
    const source = find(id)
    if (source) {
      const idx = source.tabs.indexOf(id)
      source.tabs.splice(idx, 1)
      if (source.active === id) source.active = source.tabs[Math.min(idx, source.tabs.length - 1)]
    } else state.floating = state.floating.filter((f) => f.id !== id)
  }
  function finish(id) {
    render()
    focus(id)
    publish()
  }
  function canFloat(id) {
    return find(id) && panes.length - state.floating.length > 1
  }
  function floatPane(id, bounds = {}) {
    if (disposed || !canFloat(id)) return
    const n = state.floating.length
    const box = { id, x: 24 + n * 22, y: 26 + n * 22, width: 360, height: 300 }
    for (const key of ['x', 'y', 'width', 'height'])
      if (Number.isFinite(bounds[key])) box[key] = bounds[key]
    if (box.width <= 0 || box.height <= 0) throw new RangeError('Invalid pane size')
    cancelEdit()
    detach(id)
    state.root = replace(state.root, null, null)
    state.floating.push(box)
    finish(id)
  }
  // Address the destination by any stable pane ID. Numeric sides also accept old two-column calls.
  function move(id, to, where = 'center') {
    if (disposed || !byId.has(id) || !['center', ...positions].includes(where)) return
    const list = groups(state.root)
    const dest = typeof to === 'number' ? list[to] : find(to)
    if (!dest) {
      if (to === 1 && list.length === 1) return move(id, list[0].active, vertical ? 'bottom' : 'right')
      return
    }
    if (dest === find(id) && (where === 'center' || dest.tabs.length === 1)) return
    cancelEdit()
    detach(id)
    let next = dest
    if (where === 'center') {
      dest.tabs.push(id)
      dest.active = id
    } else {
      const start = where === 'left' || where === 'top'
      const added = leaf([id])
      next = branch(
        start ? added : dest,
        start ? dest : added,
        ['left', 'right'].includes(where) ? 'x' : 'y',
        50,
      )
    }
    state.root = replace(state.root, dest, next)
    finish(id)
  }
  function actions(anchor, group) {
    const id = group.active,
      items = []
    if (group.tabs?.length > 1) {
      for (const [key, delta] of [
        ['previous', -1],
        ['next', 1],
      ]) {
        const i = group.tabs.indexOf(id),
          j = i + delta
        items.push({
          label: msg(key),
          disabled: !group.tabs[j],
          onClick: () => {
            group.tabs.splice(i, 1)
            group.tabs.splice(j, 0, id)
            finish(id)
          },
        })
      }
      for (const side of positions)
        items.push({
          label: msg('dock' + side[0].toUpperCase() + side.slice(1)),
          onClick: () => move(id, id, side),
        })
    }
    for (const g of groups(state.root))
      if (g !== group)
        items.push({ label: msg('merge') + title(g.active), onClick: () => move(id, g.active) })
    if (canFloat(id)) items.push({ label: msg('float'), onClick: () => floatPane(id) })
    if (!items.length) return
    popup = menu({
      anchor,
      label: msg('dock'),
      items,
      align: 'end',
      onClose: () => {
        popup = null
        anchor.setAttribute('aria-expanded', 'false')
      },
    })
    anchor.setAttribute('aria-expanded', 'true')
  }
  function pane(group) {
    const area = element('div', 'morsPane')
    const options = button({
      label: msg('dock') + ' · ' + title(group.active),
      size: 'compact',
      tone: 'quiet',
      icon: 'more',
      iconOnly: true,
      disabled: panes.length - state.floating.length === 1,
      onClick: () => actions(options, group),
    })
    options.setAttribute('aria-haspopup', 'menu')
    options.setAttribute('aria-expanded', 'false')
    const strip = tabs({
      label: msg('panel'),
      size: 'compact',
      value: group.active,
      items: group.tabs.map((id) => ({ value: id, label: title(id), content: byId.get(id).content })),
      onChange: (id) => {
        group.active = id
        options.setAttribute('aria-label', msg('dock') + ' · ' + title(id))
        publish()
      },
      onReorder: (ids) => {
        group.tabs = ids
        publish()
      },
      onContextMenu: (item) => {
        if (group.active !== item.value) {
          strip.setValue(item.value)
          group.active = item.value
          options.setAttribute('aria-label', msg('dock') + ' · ' + title(item.value))
          publish()
        }
        actions(options, group)
      },
    })
    views.push({ group, area, strip, control: strip })
    area.ondragstart = (e) => {
      const tab = e.target.closest('[data-tab]')
      if (tab?.parentElement !== strip.firstElementChild) return
      drag = group.tabs[+tab.dataset.tab]
      e.dataTransfer.setData('application/x-mors-pane', drag)
    }
    area.ondragend = () => {
      drag = null
      clearDrop()
    }
    area.ondragover = (e) => {
      if (!drag) return
      e.preventDefault()
      clearDrop()
      const side = zone(e, area)
      if (
        group === find(drag) &&
        (group.tabs.length === 1 || side === 'center' || e.target.closest('[data-tab]'))
      )
        return
      highlight = area
      area.dataset.drop = side
    }
    area.ondragleave = (e) => {
      if (!area.contains(e.relatedTarget)) clearDrop()
    }
    area.ondrop = (e) => {
      if (!drag) return
      e.preventDefault()
      const id = drag,
        side = area.dataset.drop ?? 'center'
      drag = null
      clearDrop()
      move(id, group.active, side)
    }
    area.append(strip, options)
    return area
  }
  function build(node) {
    if (node.tabs) return pane(node)
    const a = build(node.first),
      b = build(node.second)
    const control = split(a, b, {
      vertical: node.axis === 'y',
      value: node.ratio,
      label: msg('resize') + ' · ' + title(groups(node.first)[0].active),
      onChange: (v) => (node.ratio = v),
      onCommit: publish,
    })
    views.push({ control })
    return control
  }
  function fit(f) {
    const w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return { ...f }
    const width = Math.min(w, Math.max(210, f.width)),
      height = Math.min(h, Math.max(124, f.height))
    return { width, height, x: bounded(f.x, 0, w - width), y: bounded(f.y, 0, h - height) }
  }
  function place(f) {
    const node = floating.get(f.id).node
    const { x, y, width, height } = fit(f)
    Object.assign(node.style, {
      left: x + 'px',
      top: y + 'px',
      width: width + 'px',
      height: height + 'px',
      zIndex: 2 + state.floating.indexOf(f),
    })
  }
  function windowFor(f) {
    const node = element('section', 'morsDockWindow')
    node.setAttribute('aria-label', title(f.id))
    const bar = element('div', 'morsDockTitle'),
      body = element('div', 'morsDockBody')
    const header = button({
      size: 'compact',
      tone: 'quiet',
      label: title(f.id),
      icon: 'more',
      title: msg('move'),
    })
    const attach = () => actions(back, { active: f.id })
    function landing(event) {
      // A title dropped over a tab bar docks there. The rest of the canvas stays free for positioning.
      for (const { area, group } of views) {
        if (!area) continue
        const r = area.getBoundingClientRect()
        if (
          event.clientX >= r.left &&
          event.clientX < r.right &&
          event.clientY >= r.top &&
          event.clientY < r.top + Math.min(48, r.height)
        )
          return { area, group }
      }
    }
    const grip = button({
      size: 'compact',
      tone: 'quiet',
      label: msg('resize'),
      icon: 'fit',
      iconOnly: true,
    })
    const back = button({ size: 'compact', tone: 'plain', label: msg('return'), onClick: attach })
    back.setAttribute('aria-haspopup', 'menu')
    back.setAttribute('aria-expanded', 'false')
    bar.append(header, back)
    body.append(byId.get(f.id).content)
    node.append(bar, body, grip)
    floating.set(f.id, { node, header, grip })
    function raise() {
      if (disposed || floating.get(f.id)?.node !== node) return
      if (state.floating.at(-1) === f) return
      state.floating.splice(state.floating.indexOf(f), 1)
      state.floating.push(f)
      state.floating.forEach(place)
      publish()
    }
    node.addEventListener('focusin', raise)
    node.onpointerdown = raise
    function adjust(start, resize, dx, dy) {
      if (resize) {
        f.width = bounded(start.width + dx, Math.min(start.width, 210), el.clientWidth - start.x)
        f.height = bounded(start.height + dy, Math.min(start.height, 124), el.clientHeight - start.y)
      } else {
        f.x = bounded(start.x + dx, 0, el.clientWidth - start.width)
        f.y = bounded(start.y + dy, 0, el.clientHeight - start.height)
      }
      place(f)
    }
    for (const handle of [header, grip]) {
      const resize = handle === grip
      handle.setAttribute('aria-label', (resize ? msg('resize') : msg('move')) + ' · ' + title(f.id))
      handle.onkeydown = (e) => {
        const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
        if (!d || e.isComposing || disposed) return
        e.preventDefault()
        const amount = e.shiftKey ? 32 : 8
        adjust(fit(f), resize, d[0] * amount, d[1] * amount)
        publish()
      }
      handle.onclick = (e) => {
        if (e.detail !== 0) return
        if (resize) {
          const rect = fit(f)
          adjust(rect, true, 360 - rect.width, 300 - rect.height)
          publish()
        } else attach()
      }
      handle.onpointerdown = (e) => {
        if (e.button || !e.isPrimary) return
        let target
        const start = fit(f),
          saved = { ...f }
        dragSession(handle, e, {
          threshold: 2,
          axis: 'xy',
          move: (m) => {
            adjust(start, resize, m.clientX - e.clientX, m.clientY - e.clientY)
            if (resize) return
            clearDrop()
            target = landing(m)
            if (target) {
              highlight = target.area
              highlight.dataset.drop = 'center'
            }
          },
          cancel: () => {
            clearDrop()
            Object.assign(f, saved)
            place(f)
          },
          end: () => {
            clearDrop()
            if (target) move(f.id, target.group.active)
            else publish()
          },
        })
      }
    }
    return node
  }
  const observer = new ResizeObserver(() => state.floating.forEach(place))
  observer.observe(el)
  function render() {
    release()
    el.replaceChildren(build(state.root), ...state.floating.map(windowFor))
    state.floating.forEach(place)
  }
  render()
  return Object.assign(el, {
    move,
    floatPane,
    cancelEdit,
    getLayout: snapshot,
    setLayout(next) {
      if (disposed) return
      const data = validate(next, byId, vertical)
      cancelEdit()
      state = data
      render()
    },
    destroy() {
      if (disposed) return
      disposed = true
      observer.disconnect()
      release()
      el.replaceChildren()
    },
  })
}
