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
  let frame = 0
  function place() {
    frame = 0
    if (!anchor.isConnected || !anchor.getClientRects().length) {
      close(false)
      return
    }
    const box = anchor.getBoundingClientRect()
    if (matchWidth) el.style.width = box.width + 'px'
    const w = el.offsetWidth,
      h = el.offsetHeight
    const x =
      point?.x ??
      (align === 'end' ? box.right - w : align === 'center' ? box.left + (box.width - w) / 2 : box.left)
    const bottom = point?.y ?? box.bottom + 6,
      above = (point?.y ?? box.top) - h - 6
    const y =
      (side === 'top' && above >= 8) || (bottom + h > innerHeight - 8 && above >= 8) ? above : bottom
    el.style.left = bounded(x, 8, Math.max(8, innerWidth - w - 8)) + 'px'
    el.style.top = bounded(y, 8, Math.max(8, innerHeight - h - 8)) + 'px'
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
