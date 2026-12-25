const svgNS = 'http://www.w3.org/2000/svg'
const paths = {
  leftPanel: 'M4 4h16v16H4ZM9 4v16',
  rightPanel: 'M4 4h16v16H4ZM15 4v16',
  bottomPanel: 'M4 4h16v16H4ZM4 15h16',
  history: 'M3 5v5h5M3 10a9 9 0 1 1 1 7m8-10v5l4 2',
  activity: 'M2 12h5l3-8 4 16 3-8h5',
  stop: 'M6 6h12v12H6Z',
  focus: 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',

  minus: 'M5 12h14',
  fit: 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  map: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15M15 6v15',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18ZM12 11v5m0-9v.3',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  more: 'M5 12h.4M12 12h.4M19 12h.4',
  grid: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2',
  copy: 'M9 9h12v12H9ZM15 6V3H3v12h3',
  folder: 'M3 5h7l2 2h9v12H3Z',
  file: 'M6 3h8l4 4v14H6ZM14 3v5h4',
  cube: 'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10',
  eye: 'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  eyeOff: 'M3 3l18 18M8 6Q16 3 22 12l-3 4M5 8l-3 4q7 10 15 6',
  layers: 'M2 8 12 3 22 8 12 13ZM3 12l9 5 9-5M3 16l9 5 9-5',
  chevron: 'M9 5l7 7-7 7',

  pipette: 'M14 5l4 4m-8 0 5 5m-4-4-8 8v3h3l8-8m-1-5 5-5a2 2 0 0 1 3 3l-5 5',
  link: 'M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2m2 7a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2',
  star: 'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',
  check: 'M5 12l5 5 10-11',
  right: 'M5 12h14m-7-7 7 7-7 7',
  add: 'M4 12h16M12 4v16',
  close: 'M5 5l14 14M5 19 19 5',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  reload: 'M4 11a8 8 0 1 1 2 6M4 4v7h7',
  save: 'M5 15v5h14v-5M12 3v12m-5-5 5 5 5-5',
  play: 'M6 4v16l13-8Z',
  pause: 'M8 5v14M16 5v14',
  remove: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
}
function icon(name) {
  const svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('class', 'sym morsIcon')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  const item = document.createElementNS(svgNS, Object.hasOwn(paths, name) ? 'path' : 'use')
  item.setAttribute(
    Object.hasOwn(paths, name) ? 'd' : 'href',
    Object.hasOwn(paths, name) ? paths[name] : '#' + name,
  )
  svg.append(item)
  return svg
}
function element(tag, classes = '') {
  const item = document.createElement(tag)
  item.className = classes
  return item
}
function size(el, opt) {
  if (opt.size === 'compact' || opt.size === 'large') el.classList.add(opt.size)
  if (opt.disabled) el.disabled = true
  if (opt.label) el.setAttribute('aria-label', opt.label)
  if (opt.title) el.title = opt.title
  return el
}
function layout(kind, children, opt = {}) {
  const item = element('div', 'morsLayout ' + kind)
  if (opt.gap != null) item.style.setProperty('--mors-gap', Number(opt.gap) + 'px')
  if (opt.wrap) item.style.flexWrap = 'wrap'
  if (opt.label) {
    item.setAttribute('role', 'group')
    item.setAttribute('aria-label', opt.label)
  }
  item.append(...children)
  return item
}
// Stable event targets owned by a control. Keep its root in the host layout after teardown.
export function controlEvents(root) {
  const lifetime = new AbortController()
  const options = { signal: lifetime.signal }
  return {
    signal: lifetime.signal,
    on: (target, type, handler) => target.addEventListener(type, handler, options),
    destroy() {
      lifetime.abort()
      root.inert = true
    },
  }
}
// One pointer session for continuous edits. Only the last move per frame is painted.
const drags = new WeakMap()
export function cancelDrag(node) {
  drags.get(node)?.()
}
function dragSession(node, start, { move, end, cancel, tap, threshold = 0, axis = 'x' }) {
  cancelDrag(node)
  const id = start.pointerId,
    scope = new AbortController(),
    opts = { signal: scope.signal }
  let frame = 0,
    last = null,
    active = false,
    closed = false
  const flush = () => {
    frame = 0
    if (last) {
      const event = last
      last = null
      move(event)
    }
  }
  function update(event) {
    if (event.pointerId !== id || closed) return
    const dx = event.clientX - start.clientX,
      dy = event.clientY - start.clientY
    if (!active && (axis === 'x' ? Math.abs(dx) : Math.hypot(dx, dy)) < threshold) return
    active = true
    last = event
    if (!frame) frame = requestAnimationFrame(flush)
  }
  function finish(event, abort) {
    if (closed || (event.pointerId != null && event.pointerId !== id)) return
    closed = true
    drags.delete(node)
    scope.abort()
    if (frame) cancelAnimationFrame(frame)
    if (node.hasPointerCapture(id)) node.releasePointerCapture(id)
    if (abort) cancel?.()
    else if (active) {
      flush()
      end?.()
    } else tap?.()
  }
  node.setPointerCapture(id)
  const stop = () => finish(start, true)
  drags.set(node, stop)
  node.addEventListener('pointermove', update, opts)
  node.addEventListener('pointerup', (event) => finish(event, false), opts)
  for (const type of ['pointercancel', 'lostpointercapture'])
    node.addEventListener(type, (event) => finish(event, true), opts)
  window.addEventListener('blur', (event) => finish(event, true), opts)
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        finish(event, true)
      }
    },
    { capture: true, signal: scope.signal },
  )
  if (!threshold) update(start)
  return stop
}
const scaleFor = (event) => (event.shiftKey ? 10 : 1) / (event.ctrlKey || event.metaKey ? 10 : 1)
const decimalPlaces = (n) =>
  Math.max(0, (String(n).split('.')[1] || '').length, Number(String(n).split('e-')[1] || 0))
function bounded(n, low, high) {
  return Math.max(low, Math.min(high, n))
}
export { svgNS, icon, element, size, layout, dragSession, scaleFor, decimalPlaces, bounded }
