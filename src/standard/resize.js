import { controlEvents, element, cancelDrag, dragSession, bounded } from '../core.js'

// Shared by percentage splits and pixel-sized workspace edges.
export function resizeHandle({
  label,
  vertical = false,
  read,
  limits,
  snapshot = read,
  scale = () => 1,
  change,
  commit,
  reset,
}) {
  const grip = element('div', 'morsGrip')
  const events = controlEvents(grip)
  grip.tabIndex = 0
  grip.setAttribute('role', 'separator')
  grip.setAttribute('aria-label', label)
  grip.setAttribute('aria-orientation', vertical ? 'horizontal' : 'vertical')
  function sync() {
    const [min, max] = limits()
    grip.setAttribute('aria-valuemin', Math.round(min))
    grip.setAttribute('aria-valuemax', Math.round(max))
    grip.setAttribute('aria-valuenow', Math.round(read()))
  }
  events.on(grip, 'pointerdown', (e) => {
    if (e.button || !e.isPrimary) return
    e.preventDefault()
    const start = read(),
      initial = snapshot(),
      factor = scale()
    dragSession(grip, e, {
      axis: 'xy',
      threshold: 1,
      move: (m) =>
        change(
          bounded(
            start + factor * (vertical ? m.clientY - e.clientY : m.clientX - e.clientX),
            ...limits(),
          ),
        ),
      cancel: () => change(initial),
      end: () => commit?.(read()),
    })
  })
  events.on(grip, 'keydown', (e) => {
    const dir = vertical ? { ArrowDown: 1, ArrowUp: -1 } : { ArrowRight: 1, ArrowLeft: -1 }
    const [min, max] = limits()
    if (!dir[e.key] && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const next =
      e.key === 'Home'
        ? min
        : e.key === 'End'
          ? max
          : read() + Math.sign(scale()) * dir[e.key] * (e.shiftKey ? 10 : 1)
    change(bounded(next, min, max))
    commit?.(read())
  })
  if (reset) events.on(grip, 'dblclick', reset)
  return Object.assign(grip, {
    sync,
    cancelEdit: () => cancelDrag(grip),
    destroy() {
      events.destroy()
      cancelDrag(grip)
    },
  })
}
