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
  const gutter = 6
  let width = 0,
    height = 0,
    compact = false,
    overlay = null,
    opener = null
  root.append(main, veil)
  main.classList.add('morsWorkbenchMain')
  function visible(k) {
    return !!panels[k] && (compact && k !== 'bottom' ? overlay === k : !closed.has(k))
  }
  function limits(k) {
    const other = k === 'left' ? 'right' : 'left'
    const max =
      k === 'bottom'
        ? height - min.mainHeight - gutter
        : width - min.mainWidth - gutter - (visible(other) ? actual[other] + gutter : 0)
    return [Math.min(min[k], Math.max(0, max)), Math.max(0, max)]
  }
  function getLayout() {
    return { sizes: { ...requested }, collapsed: edges.filter((k) => closed.has(k)) }
  }
  function notify() {
    onLayoutChange?.(getLayout())
  }
  function draw() {
    const narrow =
      width < min.mainWidth + edges.reduce((n, k) => (k === 'bottom' ? n : n + min[k] + gutter), 0)
    if (narrow !== compact) {
      compact = narrow
      overlay = opener = null
    }
    root.classList.toggle('compactWorkbench', compact)
    veil.hidden = !overlay
    const both = visible('left') && visible('right')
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
    for (const k of edges) {
      const open = visible(k),
        floating = compact && k !== 'bottom'
      panels[k].hidden = !open
      const grip = handles[k]
      grip.hidden = !open || floating
      if (!grip.hidden) grip.sync()
      root.style.setProperty('--work-' + k, grip.hidden ? '0px' : actual[k] + gutter + 'px')
    }
  }
  function setCollapsed(k, hide) {
    if (!panels[k]) return
    const floating = compact && k !== 'bottom'
    if (floating) {
      if (hide && k !== overlay) return
      if (!overlay || !panels[overlay].contains(document.activeElement)) opener = document.activeElement
      overlay = hide ? null : k
    } else if (hide) closed.add(k)
    else closed.delete(k)
    draw()
    if (floating) {
      if (hide) {
        if (opener?.isConnected) opener.focus({ preventScroll: true })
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
    width = w
    height = h
    const was = compact
    draw()
    if (was !== compact) notify()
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
