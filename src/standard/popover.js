import { element, size, bounded } from '../core.js'

// Handle Escape after the focused control has had a chance to cancel its own edit.
const layers = []
// Anchored surfaces only subscribe while visible. Keep them in the nearest modal.
export function popover({
  anchor,
  content,
  escape = true,
  side = 'bottom',
  align = 'start',
  point,
  role = 'dialog',
  label,
  matchWidth = false,
  onClose,
}) {
  const el = size(element('div', 'morsFloat'), { label })
  const scope = new AbortController(),
    signal = scope.signal
  el.setAttribute('role', role)
  el.tabIndex = -1
  el.append(content)
  const owner = anchor.closest('dialog[open],.morsFloat')
  const parent =
    (el.showPopover && anchor.closest('dialog[open],.morsFloat,[data-mors-root],[data-mors-theme]')) ||
    owner ||
    document.body
  ;(parent === document.documentElement ? document.body : parent).append(el)
  layers.push(el)
  const viewport = window.visualViewport
  let frame = 0
  function place() {
    frame = 0
    if (!anchor.isConnected || !anchor.getClientRects().length) {
      close(false)
      return
    }
    // All coordinates are CSS pixels relative to the layout viewport, even during pinch zoom.
    const box = anchor.getBoundingClientRect()
    const rtl = getComputedStyle(anchor).direction === 'rtl'
    const style = getComputedStyle(el)
    const inset = (edge) => Math.max(8, parseFloat(style.getPropertyValue('--mors-safe-' + edge)) || 0)
    const x0 = viewport?.offsetLeft ?? 0,
      y0 = viewport?.offsetTop ?? 0
    const left = x0 + inset('left'),
      top = y0 + inset('top')
    const right = x0 + (viewport?.width ?? innerWidth) - inset('right')
    const bottom = y0 + (viewport?.height ?? innerHeight) - inset('bottom')
    el.style.setProperty('--float-width', Math.max(0, right - left) + 'px')
    el.style.setProperty('--float-height', Math.max(0, bottom - top) + 'px')
    const dir = rtl ? 'rtl' : 'ltr'
    if (el.dir !== dir) el.dir = dir
    if (matchWidth) el.style.width = box.width + 'px'
    const w = el.offsetWidth,
      h = el.offsetHeight
    const end = (align === 'end') !== rtl
    const x =
      point?.x ?? (align === 'center' ? box.left + (box.width - w) / 2 : end ? box.right - w : box.left)
    const below = point?.y ?? box.bottom + 6,
      above = (point?.y ?? box.top) - h - 6
    const y = (side === 'top' || below + h > bottom) && above >= top ? above : below
    el.style.left = bounded(x, left, Math.max(left, right - w)) + 'px'
    el.style.top = bounded(y, top, Math.max(top, bottom - h)) + 'px'
  }
  function schedule() {
    if (!signal.aborted && !frame) frame = requestAnimationFrame(place)
  }
  function close(restore = true) {
    if (signal.aborted) return
    scope.abort()
    layers.splice(layers.indexOf(el), 1)
    el.dispatchEvent(new Event('close'))
    observer.disconnect()
    cancelAnimationFrame(frame)
    el.remove()
    if (restore && anchor.isConnected) anchor.focus({ preventScroll: true })
    onClose?.()
  }
  const observer = new ResizeObserver(schedule)
  observer.observe(anchor)
  observer.observe(el)
  window.addEventListener('resize', schedule, { signal })
  viewport?.addEventListener('resize', schedule, { signal })
  viewport?.addEventListener('scroll', schedule, { signal, passive: true })
  document.addEventListener(
    'scroll',
    (e) => {
      if (!el.contains(e.target)) schedule()
    },
    { signal, capture: true, passive: true },
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!el.contains(e.target) && !anchor.contains(e.target)) close(false)
    },
    { capture: true, signal },
  )
  document.addEventListener(
    'focusin',
    (e) => {
      if (!el.contains(e.target) && !anchor.contains(e.target)) close(false)
    },
    { signal },
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        escape &&
        !e.defaultPrevented &&
        !e.isComposing &&
        e.key === 'Escape' &&
        layers.at(-1) === el
      ) {
        e.preventDefault()
        e.stopPropagation()
        close(role !== 'tooltip')
      }
    },
    { signal },
  )
  owner?.addEventListener('close', () => close(false), { signal })
  if (el.showPopover) {
    el.popover = 'manual'
    el.showPopover()
  }
  place()
  if (role === 'dialog') el.focus({ preventScroll: true })
  return Object.assign(el, { close, reposition: schedule })
}
