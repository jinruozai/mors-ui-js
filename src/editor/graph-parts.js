import { msg } from '../standard/locale.js'
import { element, svgNS, bounded, dragSession } from '../core.js'
import { button } from '../standard/controls.js'

// A persistent SVG group. Coordinates are in the parent SVG's user units.
export function graphConnection({ arrow = false, interactive = false } = {}) {
  const group = document.createElementNS(svgNS, 'g')
  group.classList.add('morsGraphConnection')
  function path(attrs) {
    const node = document.createElementNS(svgNS, 'path')
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
    group.append(node)
    return node
  }
  const line = path({ class: 'wire', fill: 'none', 'vector-effect': 'non-scaling-stroke' })
  const tip = arrow && path({ d: 'M-5 -5 5 0 -5 5Z', fill: 'currentColor', stroke: 'currentColor' })
  const hit = interactive && path({ stroke: 'transparent', 'stroke-width': 19, fill: 'none' })
  if (interactive) {
    group.setAttribute('role', 'button')
    group.setAttribute('tabindex', '0')
  }
  function setEndpoints(
    x,
    y,
    endX,
    endY,
    { bend = (endX - x) / 2, offset = 0, vertical = false, returning = false, dashed = false } = {},
  ) {
    const dx = vertical ? offset : bend,
      dy = vertical ? bend : offset
    const cx = endX + (vertical || returning ? dx : -dx),
      cy = endY - (vertical ? dy : -dy)
    const d = `M${x} ${y} C${x + dx} ${y + dy} ${cx} ${cy} ${endX} ${endY}`
    line.setAttribute('d', d)
    if (dashed) line.setAttribute('stroke-dasharray', '4 5')
    else line.removeAttribute('stroke-dasharray')
    if (hit) hit.setAttribute('d', d)
    if (tip) {
      const angle = (Math.atan2(endY + cy - y - (y + dy), endX + cx - x - (x + dx)) * 180) / Math.PI
      const tx = (x + endX + 3 * (x + dx + cx)) / 8,
        ty = (y + endY + 3 * (y + dy + cy)) / 8
      tip.setAttribute('transform', `translate(${tx} ${ty}) rotate(${angle})`)
    }
  }
  return Object.assign(group, { setEndpoints })
}

export const transitionLink = graphConnection

export function stateNode({ label, content, x = 0, y = 0, selected = false }) {
  const el = element('button', 'morsStateNode')
  el.type = 'button'
  el.setAttribute('aria-label', label)
  el.setAttribute('aria-pressed', String(selected))
  el.style.left = x * 100 + '%'
  el.style.top = typeof y === 'number' ? y * 100 + '%' : y
  el.append(...(content || [label]))
  return el
}

export function graphPort({
  id,
  label = id,
  direction = 'in',
  side = direction === 'in' ? 'left' : 'right',
  offset = 0.5,
  color,
  disabled,
  onClick,
}) {
  const port = element('button', 'morsGraphPort')
  port.type = 'button'
  port.dataset.port = id
  port.dataset.direction = direction
  port.dataset.side = side
  port.title = label
  port.setAttribute('aria-label', label)
  port.disabled = !!disabled
  port.style.setProperty('--port-offset', bounded(offset, 0, 1) * 100 + '%')
  if (color) port.style.setProperty('--port-color', color)
  if (onClick) port.addEventListener('click', onClick)
  return port
}

export function portsFor(node) {
  const ports = node.ports ?? [
    { id: 'in', direction: 'in', label: msg('in') },
    { id: 'out', direction: 'out', label: msg('out') },
  ]
  const sides = ports.map((p) => p.side ?? (p.direction === 'out' ? 'right' : 'left'))
  const counts = {},
    indices = {}
  for (const side of sides) counts[side] = (counts[side] ?? 0) + 1
  return ports.map((p, i) => {
    const side = sides[i]
    indices[side] = (indices[side] ?? 0) + 1
    const offset = p.offset ?? indices[side] / (counts[side] + 1)
    return { ...p, side, offset: bounded(offset, 0, 1) }
  })
}

export function graphNode(opt) {
  const node = element('div', 'morsGraphNode')
  node.dataset.node = opt.id
  node.style.width = (opt.width ?? 128) + 'px'
  node.style.height = (opt.height ?? 58) + 'px'
  if (opt.color) node.style.setProperty('--node-tone', opt.color)
  if (opt.locked) node.classList.add('locked')
  const face =
    opt.face ??
    button({ label: opt.label, content: opt.content, icon: opt.icon, size: 'compact', tone: 'quiet' })
  face.classList.add('morsGraphFace')
  if (opt.onClick) face.addEventListener('click', opt.onClick)
  node.append(face)
  for (const p of portsFor(opt))
    node.append(graphPort({ ...p, label: opt.label + ' · ' + (p.label ?? p.id) }))
  function setPosition(x, y) {
    node.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
  }
  function setSelected(on) {
    node.classList.toggle('selected', !!on)
    if (face.tagName === 'BUTTON') face.setAttribute('aria-pressed', String(!!on))
  }
  if (opt.x != null || opt.y != null) setPosition(opt.x ?? 0, opt.y ?? 0)
  setSelected(opt.selected)
  return Object.assign(node, { setPosition, setSelected, face })
}

// Coordinates are in the graph's local space, including during zoomed marquee selection.
export function graphSelection({ value = [] } = {}) {
  const el = element('div', 'morsGraphSelection')
  el.setAttribute('aria-hidden', 'true')
  el.hidden = true
  let selected = new Set(value)
  function box(start, end, nodes, base = []) {
    const left = Math.min(start.x, end.x),
      top = Math.min(start.y, end.y)
    const right = Math.max(start.x, end.x),
      bottom = Math.max(start.y, end.y)
    el.hidden = false
    Object.assign(el.style, {
      left: left + 'px',
      top: top + 'px',
      width: right - left + 'px',
      height: bottom - top + 'px',
    })
    const ids = new Set(base)
    for (const n of nodes) {
      if (n.locked) continue
      const w = (n.width ?? 128) / 2,
        h = (n.height ?? 58) / 2
      if (n.x + w >= left && n.x - w <= right && n.y + h >= top && n.y - h <= bottom) ids.add(n.id)
    }
    return [...ids]
  }
  function setSelection(ids, mark) {
    const next = new Set(ids)
    for (const id of selected) if (!next.has(id)) mark?.(id, false)
    for (const id of next) if (!selected.has(id)) mark?.(id, true)
    selected = next
  }
  return Object.assign(el, {
    box,
    hide() {
      el.hidden = true
    },
    setSelection,
    getSelection: () => [...selected],
    has: (id) => selected.has(id),
  })
}

// One raster layer for the document, one movable outline for the camera.
export function graphMinimap({ label = msg('map'), onNavigate } = {}) {
  const el = element('div', 'morsGraphMap'),
    canvas = element('canvas'),
    windowRect = element('i')
  el.tabIndex = 0
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', label)
  el.append(canvas, windowRect)
  const ctx = canvas.getContext('2d')
  canvas.width = 264
  canvas.height = 144
  let scale = 1,
    left = 0,
    top = 0,
    center = { x: 0, y: 0 }
  function setViewport({ x, y, width, height, zoom }) {
    center = { x: (width / 2 - x) / zoom, y: (height / 2 - y) / zoom }
    Object.assign(windowRect.style, {
      left: ((-x / zoom - left) * scale) / 2.64 + '%',
      top: ((-y / zoom - top) * scale) / 1.44 + '%',
      width: ((width / zoom) * scale) / 2.64 + '%',
      height: ((height / zoom) * scale) / 1.44 + '%',
    })
  }
  function setGraph(nodes, view) {
    let x = 0,
      y = 0,
      maxX = view.width,
      maxY = view.height
    for (const n of nodes) {
      const w = (n.width ?? 128) / 2,
        h = (n.height ?? 58) / 2
      x = Math.min(x, n.x - w)
      y = Math.min(y, n.y - h)
      maxX = Math.max(maxX, n.x + w)
      maxY = Math.max(maxY, n.y + h)
    }
    scale = Math.min(242 / Math.max(1, maxX - x), 122 / Math.max(1, maxY - y))
    left = (x + maxX - 264 / scale) / 2
    top = (y + maxY - 144 / scale) / 2
    ctx.clearRect(0, 0, 264, 144)
    for (const n of nodes) {
      const w = Math.max(4, (n.width ?? 128) * scale),
        h = Math.max(3, (n.height ?? 58) * scale)
      ctx.fillStyle = n.color || '#b5adff'
      ctx.fillRect((n.x - left) * scale - w / 2, (n.y - top) * scale - h / 2, w, h)
    }
    setViewport(view)
  }
  let stop
  el.onpointerdown = (e) => {
    if (e.button || !e.isPrimary) return
    e.stopPropagation()
    const rect = canvas.getBoundingClientRect()
    stop = dragSession(el, e, {
      axis: 'xy',
      move: (m) =>
        onNavigate?.({
          x: left + (((m.clientX - rect.left) / rect.width) * 264) / scale,
          y: top + (((m.clientY - rect.top) / rect.height) * 144) / scale,
        }),
    })
  }
  el.onkeydown = (e) => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!delta) return
    e.preventDefault()
    onNavigate?.({ x: center.x + (delta[0] * 20) / scale, y: center.y + (delta[1] * 20) / scale })
  }
  return Object.assign(el, {
    setGraph,
    setViewport,
    destroy() {
      el.onpointerdown = el.onkeydown = null
      stop?.()
      el.inert = true
    },
  })
}
