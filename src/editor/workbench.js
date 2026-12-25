import { controlEvents, element, bounded } from '../core.js'
import { msg } from '../standard/locale.js'
import { resizeHandle } from '../standard/resize.js'

// The main viewport owns the remaining space. Requested sizes survive a smaller window.
export function workbench({
  main,
  left,
  right,
  bottom,
  sizes = {},
  minimum = {},
  preferredSide = 'right',
  collapsed = [],
  labels = {},
  onLayoutChange,
}) {
  const root = element('div', 'morsWorkbench')
  const events = controlEvents(root)
  const veil = element('div', 'morsWorkbenchVeil')
  const panels = { left, right, bottom },
    handles = {}
  const defaults = { left: 246, right: 304, bottom: 208, ...sizes }
  const min = { left: 184, right: 242, bottom: 108, mainWidth: 320, mainHeight: 180, ...minimum }
  const requested = { ...defaults },
    actual = {},
    closed = new Set(collapsed)
  const edges = Object.keys(panels).filter((k) => panels[k])
  const sides = edges.filter((k) => k !== 'bottom')
  const priority = sides[0] === preferredSide ? sides : [...sides].reverse()
  const gutter = 6
  const fullWidth = sides.reduce((sum, k) => sum + min[k] + gutter, min.mainWidth)
  let width = 0,
    height = 0,
    capacity = null,
    short = true,
    overlay = null,
    opener = null
  root.append(main, veil)
  main.classList.add('morsWorkbenchMain')
  // Dock capacity depends only on the container. Temporary drawers never rewrite user preferences.
  function floating(k) {
    if (overlay === k && closed.has(k)) return true
    if (k === 'bottom') return short
    return capacity !== 'both' && capacity !== k
  }
  function docked(k) {
    return !!panels[k] && !floating(k) && !closed.has(k)
  }
  function visible(k) {
    return overlay === k || docked(k)
  }
  function limits(k) {
    const other = k === 'left' ? 'right' : 'left'
    const max =
      k === 'bottom'
        ? height - min.mainHeight - gutter
        : width - min.mainWidth - gutter - (docked(other) ? actual[other] + gutter : 0)
    return [Math.min(min[k], Math.max(0, max)), Math.max(0, max)]
  }
  function getLayout() {
    return { sizes: { ...requested }, collapsed: edges.filter((k) => closed.has(k)) }
  }
  function notify() {
    onLayoutChange?.(getLayout())
  }
  function draw() {
    root.classList.toggle('compactWorkbench', sides.some(floating))
    veil.hidden = !overlay
    const both = docked('left') && docked('right')
    actual.left = bounded(
      requested.left,
      min.left,
      Math.max(min.left, width - min.mainWidth - gutter - (both ? min.right + gutter : 0)),
    )
    actual.right = bounded(
      requested.right,
      min.right,
      Math.max(min.right, width - min.mainWidth - gutter - (both ? actual.left + gutter : 0)),
    )
    actual.bottom = bounded(requested.bottom, ...limits('bottom'))
    if (overlay === 'bottom')
      root.style.setProperty('--work-sheet', Math.max(requested.bottom, min.bottom) + 'px')
    for (const k of edges) {
      const open = visible(k)
      panels[k].hidden = !open
      panels[k].toggleAttribute('data-overlay', overlay === k)
      const grip = handles[k]
      grip.hidden = !open || floating(k)
      if (!grip.hidden) grip.sync()
      root.style.setProperty('--work-' + k, grip.hidden ? '0px' : actual[k] + gutter + 'px')
    }
  }
  function setCollapsed(k, hide) {
    if (!panels[k]) return
    const drawer = floating(k)
    if (!drawer && !hide) overlay = opener = null
    if (drawer) {
      if (hide && k !== overlay) return
      if (!overlay || !panels[overlay].contains(document.activeElement)) opener = document.activeElement
      overlay = hide ? null : k
    } else if (hide) closed.add(k)
    else closed.delete(k)
    draw()
    if (drawer) {
      if (hide) {
        if (opener?.isConnected) opener.focus({ preventScroll: true })
        if (document.activeElement === document.body || panels[k].contains(document.activeElement)) {
          if (!main.hasAttribute('tabindex')) main.tabIndex = -1
          main.focus({ preventScroll: true })
        }
        opener = null
      } else {
        if (!panels[k].hasAttribute('tabindex')) panels[k].tabIndex = -1
        panels[k].focus({ preventScroll: true })
      }
    }
    notify()
  }
  for (const k of edges) {
    const node = panels[k]
    node.classList.add('morsWorkbenchPanel')
    node.dataset.side = k
    const grip = resizeHandle({
      label: labels[k] ?? msg(k + 'Panel'),
      vertical: k === 'bottom',
      read: () => actual[k],
      snapshot: () => requested[k],
      limits: () => limits(k),
      scale: () => (k === 'left' ? 1 : -1),
      change: (v) => {
        requested[k] = Math.round(v)
        draw()
      },
      commit: notify,
      reset() {
        requested[k] = defaults[k]
        draw()
        notify()
      },
    })
    handles[k] = grip
    grip.dataset.edge = k
    root.append(node, grip)
  }
  function measure() {
    const w = root.clientWidth,
      h = root.clientHeight
    if (!w || !h || (width === w && height === h)) return
    const next =
      w >= fullWidth ? 'both' : (priority.find((k) => w >= min.mainWidth + min[k] + gutter) ?? null)
    const low = !!bottom && h < min.mainHeight + min.bottom + gutter
    const changed = !width || capacity !== next || short !== low
    if (changed) cancelEdit()
    width = w
    height = h
    capacity = next
    short = low
    if (changed) {
      // Keep focus, scroll position and the same DOM instance across a change of presentation.
      const focused = edges.find((k) => panels[k].contains(document.activeElement))
      if (overlay && !floating(overlay)) overlay = opener = null
      if (focused && floating(focused)) overlay = focused
    }
    draw()
    if (changed) notify()
  }
  const observer = new ResizeObserver(measure)
  observer.observe(root)
  function cancelEdit() {
    for (const k of edges) handles[k].cancelEdit()
  }
  function setLayout(next) {
    cancelEdit()
    overlay = opener = null
    if (next.collapsed) {
      closed.clear()
      for (const k of next.collapsed) closed.add(k)
    }
    for (const k of edges) if (Number.isFinite(next.sizes?.[k])) requested[k] = next.sizes[k]
    draw()
  }
  events.on(veil, 'click', () => setCollapsed(overlay, true))
  events.on(root, 'keydown', (e) => {
    if (e.key === 'Escape' && !e.isComposing && !e.defaultPrevented && overlay) {
      e.preventDefault()
      setCollapsed(overlay, true)
    }
  })
  draw()
  return Object.assign(root, {
    measure,
    cancelEdit,
    getLayout,
    setLayout,
    setCollapsed,
    isCollapsed: (k) => !visible(k),
    toggle: (k) => setCollapsed(k, visible(k)),
    reset() {
      setLayout({ sizes: defaults, collapsed })
      notify()
    },
    destroy() {
      events.destroy()
      observer.disconnect()
      for (const k of edges) handles[k].destroy()
    },
  })
}
