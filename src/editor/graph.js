import { msg } from '../standard/locale.js'
import { zoomAt } from './viewport.js'
import { element, svgNS, bounded, dragSession } from '../core.js'
import { button } from '../standard/controls.js'
import { toolbar } from '../standard/composition.js'
import { graphNode, graphConnection, graphSelection, graphMinimap, portsFor } from './graph-parts.js'

// Positions are node centres in document pixels. The camera never rewrites the model.
function point(n, port) {
  const { side, offset } = port
  const x = side === 'left' ? 0 : side === 'right' ? 1 : offset
  const y = side === 'top' ? 0 : side === 'bottom' ? 1 : offset
  return { x: n.x + (x - 0.5) * n.width, y: n.y + (y - 0.5) * n.height }
}
function endpoint(node, port, direction) {
  const p =
    port === undefined
      ? node?.ports.find((p) => p.direction === direction)
      : node?.ports.find((p) => p.id === port)
  if (!p || p.direction !== direction) throw new RangeError('Unknown ' + direction + ' port: ' + port)
  return p
}
function samePorts(a, b) {
  if (a.length !== b.length) return false
  return a.every((p, i) => {
    const q = b[i]
    return (
      p.id === q.id &&
      p.side === q.side &&
      p.offset === q.offset &&
      p.color === q.color &&
      p.label === q.label &&
      p.type === q.type &&
      p.disabled === q.disabled &&
      p.direction === q.direction
    )
  })
}
function validate(nodes, edges) {
  const byId = new Map(),
    links = new Map()
  for (const n of nodes) {
    if (
      typeof n.id !== 'string' ||
      !n.id ||
      byId.has(n.id) ||
      ![n.x, n.y, n.width ?? 1, n.height ?? 1].every(Number.isFinite) ||
      (n.width ?? 1) <= 0 ||
      (n.height ?? 1) <= 0
    )
      throw new TypeError('Invalid graph node: ' + n.id)
    const ports = portsFor(n)
    if (
      ports.some(
        (p) =>
          !p.id ||
          typeof p.id !== 'string' ||
          !['in', 'out'].includes(p.direction) ||
          !['top', 'left', 'bottom', 'right'].includes(p.side) ||
          !Number.isFinite(p.offset),
      )
    )
      throw new TypeError('Invalid port on ' + n.id)
    if (new Set(ports.map((p) => p.id)).size !== ports.length)
      throw new TypeError('Repeated port on ' + n.id)
    byId.set(n.id, {
      ...n,
      original: n,
      width: n.width ?? 128,
      height: n.height ?? 58,
      ports,
      links: [],
    })
  }
  const pairs = new Map()
  for (const e of edges) {
    if (typeof e.id !== 'string' || !e.id || links.has(e.id))
      throw new TypeError('Invalid graph edge: ' + e.id)
    const a = byId.get(e.from),
      b = byId.get(e.to)
    const start = endpoint(a, e.fromPort, 'out'),
      end = endpoint(b, e.toPort, 'in')
    const link = { ...e, a, b, start, end }
    a.links.push(link)
    b.links.push(link)
    links.set(e.id, link)
    if (!pairs.has(a)) pairs.set(a, new Set())
    pairs.get(a).add(b)
  }
  for (const e of links.values()) e.reverse = !!pairs.get(e.b)?.has(e.a)
  return { byId, links }
}
function updateEdge(e, autoSide) {
  const { a, b, start, end } = e
  const sign = b.x >= a.x ? 1 : -1
  const vertical = start.side === 'bottom' || start.side === 'top'
  if (autoSide && !vertical && Math.abs(a.x - b.x) < (a.width + b.width) / 2 + 12) {
    const side = b.y >= a.y ? 'right' : 'left'
    const p = point(a, { ...start, side }),
      q = point(b, { ...end, side })
    const bend = (side === 'right' ? 1 : -1) * bounded(Math.abs(p.x - q.x) + 44, 44, 140)
    e.el.setEndpoints(p.x, p.y, q.x, q.y, { bend, returning: true, dashed: e.dashed })
    return
  }
  const flip = autoSide && sign < 0 && !vertical
  const p = point(a, flip ? { ...start, side: 'left' } : start),
    q = point(b, flip ? { ...end, side: 'right' } : end)
  const dist = vertical ? q.y - p.y : q.x - p.x
  const dir = autoSide && !vertical ? sign : start.side === 'left' || start.side === 'top' ? -1 : 1
  const bend = dir * bounded(Math.abs(dist) * 0.48, 16, 150)
  e.el.setEndpoints(p.x, p.y, q.x, q.y, {
    bend,
    vertical,
    offset: e.reverse ? dir * 22 : 0,
    dashed: e.dashed,
  })
}

export function graphCanvas(opt = {}) {
  const root = element('div', 'morsGraphBoard'),
    world = element('div', 'morsGraphWorld')
  const wires = document.createElementNS(svgNS, 'svg'),
    layer = element('div', 'morsGraphNodes')
  wires.setAttribute('class', 'morsGraphWires')
  root.tabIndex = 0
  root.setAttribute('role', 'group')
  root.setAttribute('aria-label', opt.label || msg('graph'))
  if (opt.height) root.style.height = opt.height + 'px'
  const selection = opt.selection ?? graphSelection()
  world.append(wires, layer, selection)
  root.append(world)
  const viewport = { width: 0, height: 0, x: 0, y: 0, zoom: 1 }
  let nodes = new Map(),
    edges = new Map(),
    chosen = null,
    source = null,
    connecting = false,
    draft,
    stop,
    dead = false
  let target = null,
    space = false,
    skipClick = false,
    skipTimer
  const editable = opt.readOnly !== true
  if (!editable) root.classList.add('readOnly')
  const getViewport = () => ({ ...viewport })
  const mini = opt.minimap || opt.controls ? graphMinimap({ onNavigate: (p) => center(p) }) : null
  if (mini) {
    mini.hidden = !opt.minimap
    root.append(mini)
  }
  const zoomText = element('output')
  function updateMap() {
    if (mini && !mini.hidden) mini.setGraph([...nodes.values()], viewport)
  }
  function camera(next, notify = false) {
    for (const k of ['x', 'y', 'zoom']) if (Number.isFinite(next[k])) viewport[k] = next[k]
    viewport.zoom = bounded(viewport.zoom, 0.15, 3)
    const { x, y, zoom } = viewport
    world.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')'
    root.style.backgroundPosition = x + 'px ' + y + 'px'
    const spacing = 18 * zoom * (zoom < 0.45 ? 4 : zoom < 0.8 ? 2 : 1)
    root.style.backgroundSize = spacing + 'px ' + spacing + 'px'
    zoomText.textContent = Math.round(100 * zoom) + '%'
    if (mini && !mini.hidden) mini.setViewport(viewport)
    if (notify) opt.onViewportChange?.(getViewport())
  }
  function center(p, zoom = viewport.zoom) {
    camera({ x: viewport.width / 2 - p.x * zoom, y: viewport.height / 2 - p.y * zoom, zoom }, true)
  }
  function fit() {
    let l = Infinity,
      r = -Infinity,
      t = Infinity,
      b = -Infinity
    for (const n of nodes.values()) {
      l = Math.min(l, n.x - n.width / 2)
      r = Math.max(r, n.x + n.width / 2)
      t = Math.min(t, n.y - n.height / 2)
      b = Math.max(b, n.y + n.height / 2)
    }
    if (!nodes.size || !viewport.width) return
    const height = viewport.height - (opt.controls ? 34 : 0)
    const zoom = bounded(Math.min((viewport.width - 36) / (r - l), (height - 36) / (b - t)), 0.15, 1.25)
    camera({ x: (viewport.width - (l + r) * zoom) / 2, y: (height - (t + b) * zoom) / 2, zoom }, true)
  }
  function zoomBy(factor, x = viewport.width / 2, y = viewport.height / 2) {
    camera(zoomAt(viewport, bounded(viewport.zoom * factor, 0.15, 3), x, y), true)
  }
  if (opt.controls) {
    const action = (label, icon, onClick) =>
      button({ label, icon, onClick, tone: 'quiet', size: 'compact', iconOnly: true })
    const bar = toolbar(
      [
        action(msg('zoomOut'), 'minus', () => zoomBy(0.8)),
        zoomText,
        action(msg('zoomIn'), 'add', () => zoomBy(1.25)),
        action(msg('fit'), 'fit', fit),
        button({
          icon: 'map',
          iconOnly: true,
          label: msg('mini'),
          tone: 'quiet',
          size: 'compact',
          pressed: !!opt.minimap,
          onChange: (shown) => {
            mini.hidden = !shown
            updateMap()
          },
        }),
      ],
      { label: msg('canvas'), gap: 1 },
    )
    bar.classList.add('morsGraphTools')
    root.append(bar)
  }
  function toWorld(x, y, rect = root.getBoundingClientRect()) {
    return {
      x: (x - rect.left - root.clientLeft - viewport.x) / viewport.zoom,
      y: (y - rect.top - root.clientTop - viewport.y) / viewport.zoom,
    }
  }
  function select(ids, notify = false) {
    selection.setSelection(
      ids.filter((id) => nodes.has(id)),
      (id, on) => nodes.get(id)?.el.setSelected(on),
    )
    if (notify) opt.onSelectionChange?.(selection.getSelection())
  }
  function selectEdge(id, notify = false) {
    const old = edges.get(chosen),
      edge = edges.get(id)?.selectable === false ? null : edges.get(id)
    old?.el.classList.remove('selected')
    old?.el.setAttribute('aria-pressed', 'false')
    chosen = edge ? id : null
    edge?.el.classList.add('selected')
    edge?.el.setAttribute('aria-pressed', 'true')
    if (notify) opt.onEdgeChange?.(chosen)
  }
  function highlight(port) {
    if (target === port) return
    target?.classList.remove('target')
    target = port
    target?.classList.add('target')
  }
  function cancelConnection() {
    if (!connecting) return
    connecting = false
    source?.node.el.classList.remove('source')
    source = null
    highlight(null)
    draft?.remove()
    draft = null
    root.classList.remove('connecting')
    opt.onConnectionChange?.(false, null)
  }
  function beginConnection(id, portId) {
    if (!editable || !opt.onConnect) return
    cancelConnection()
    if (id != null) {
      const node = nodes.get(id)
      const port = node?.ports.find((p) => (portId == null ? p.direction === 'out' : p.id === portId))
      if (!port || port.disabled) return
      source = { node, port }
      node.el.classList.add('source')
    }
    connecting = true
    root.classList.add('connecting')
    opt.onConnectionChange?.(true, id ?? null)
  }
  function candidate(node, portId) {
    if (!source || !node || node === source.node) return
    const input = source.port.direction === 'out'
    const port = node.ports.find((p) =>
      portId == null ? p.direction === (input ? 'in' : 'out') : p.id === portId,
    )
    if (!port || port.disabled || port.direction === source.port.direction) return
    const edge = input
      ? { from: source.node.id, fromPort: source.port.id, to: node.id, toPort: port.id }
      : { from: node.id, fromPort: port.id, to: source.node.id, toPort: source.port.id }
    if (opt.canConnect?.(edge) === false) return
    return { edge, port }
  }
  function complete(node, portId) {
    const match = candidate(node, portId)
    if (!match) return false
    const { edge } = match
    const existing = nodes
      .get(edge.from)
      .links.find(
        (e) =>
          e.from === edge.from &&
          e.to === edge.to &&
          e.start.id === edge.fromPort &&
          e.end.id === edge.toPort,
      )
    cancelConnection()
    if (existing) selectEdge(existing.id, true)
    else opt.onConnect?.(edge)
    return true
  }
  function cancel() {
    stop?.()
    stop = null
    cancelConnection()
  }
  function setGraph(data) {
    const next = validate(data.nodes, data.edges ?? [])
    cancel()
    const retained = selection.getSelection()
    for (const n of nodes.values()) if (!next.byId.has(n.id)) n.el.remove()
    for (const e of edges.values()) if (!next.links.has(e.id)) e.el.remove()
    for (const n of next.byId.values()) {
      const old = nodes.get(n.id)
      const same =
        old &&
        old.label === n.label &&
        old.width === n.width &&
        old.height === n.height &&
        old.icon === n.icon &&
        old.locked === n.locked &&
        old.color === n.color &&
        old.content === n.content &&
        old.revision === n.revision &&
        samePorts(old.ports, n.ports)
      if (same) n.el = old.el
      else {
        const ports =
          editable && opt.onConnect ? n.ports : n.ports.map((p) => ({ ...p, disabled: true }))
        n.el = graphNode({ ...n, ports, face: opt.renderNode?.(n.original) })
        if (old) old.el.replaceWith(n.el)
        else layer.append(n.el)
      }
      if (same && (old.x !== n.x || old.y !== n.y)) n.el.setPosition(n.x, n.y)
      if (!same) {
        n.el.setSelected(selection.has(n.id))
        if (n.el.face.tagName !== 'BUTTON') {
          n.el.face.tabIndex = 0
          n.el.face.setAttribute('role', 'group')
          n.el.face.setAttribute('aria-label', n.label)
        }
      }
    }
    for (const e of next.links.values()) {
      const old = edges.get(e.id)
      const interactive = e.selectable !== false
      if (old && old.selectable === e.selectable && old.arrow === e.arrow) e.el = old.el
      else {
        e.el = graphConnection({ interactive, arrow: e.arrow !== false })
        e.el.dataset.edge = e.id
        e.el.classList.add('edgeLink')
        if (old) old.el.replaceWith(e.el)
        else wires.append(e.el)
      }
      if (
        old?.el !== e.el ||
        old.label !== e.label ||
        old.a.label !== e.a.label ||
        old.b.label !== e.b.label
      )
        e.el.setAttribute('aria-label', e.label || e.a.label + ' → ' + e.b.label)
      if (!old || old.el !== e.el || old.color !== e.color)
        e.el.style.setProperty('--wire-color', e.color ?? '')
      if (
        old?.el !== e.el ||
        old.a.el !== e.a.el ||
        old.b.el !== e.b.el ||
        old.a.x !== e.a.x ||
        old.a.y !== e.a.y ||
        old.b.x !== e.b.x ||
        old.b.y !== e.b.y ||
        old.start.id !== e.start.id ||
        old.end.id !== e.end.id ||
        old.reverse !== e.reverse ||
        old.dashed !== e.dashed
      )
        updateEdge(e, opt.autoSide)
    }
    nodes = next.byId
    edges = next.links
    select(retained)
    selectEdge(chosen)
    updateMap()
  }
  function activate(n, event) {
    if (connecting) {
      if (source) complete(n)
      else beginConnection(n.id)
      return
    }
    if (opt.multi !== false && !n.locked && (event.shiftKey || event.ctrlKey || event.metaKey)) {
      const ids = selection.getSelection()
      select(selection.has(n.id) ? ids.filter((id) => id !== n.id) : [...ids, n.id], true)
      return
    }
    if (!n.locked) select([n.id], true)
    opt.onChange?.(n.id)
  }
  function origins(n) {
    const group = selection.has(n.id) ? selection.getSelection() : [n.id]
    return group
      .map((id) => nodes.get(id))
      .filter((item) => !item.locked)
      .map((item) => ({ item, x: item.x, y: item.y }))
  }
  function move(group, dx, dy) {
    const changed = new Set()
    for (const { item: n, x, y } of group) {
      const p =
        !dx && !dy
          ? { x, y }
          : (opt.constrain?.(n.id, { x: x + dx, y: y + dy }) ?? { x: x + dx, y: y + dy })
      n.x = p.x
      n.y = p.y
      n.el.setPosition(n.x, n.y)
      for (const e of n.links) changed.add(e)
    }
    for (const e of changed) updateEdge(e, opt.autoSide)
  }
  function commit(group) {
    const changes = group
      .filter(({ item, x, y }) => item.x !== x || item.y !== y)
      .map(({ item }) => ({ id: item.id, x: item.x, y: item.y }))
    if (changes.length) {
      updateMap()
      opt.onMoveEnd?.(changes)
    }
  }
  function ignoreClick() {
    skipClick = true
    clearTimeout(skipTimer)
    skipTimer = setTimeout(() => (skipClick = false), 0)
  }
  const controls =
    '.morsGraphTools,.morsGraphMap,[data-graph-control],input,select,textarea,label,[contenteditable=true],a,button:not(.morsGraphFace,.morsGraphPort)'
  const nodeAt = (el) => nodes.get(el?.closest('[data-node]')?.dataset.node)
  const portAt = (el) => el?.closest('[data-port]')?.dataset.port
  function session(e, options) {
    const done = () => {
      stop = null
      root.classList.remove('panning')
    }
    stop = dragSession(root, e, {
      threshold: 3,
      axis: 'xy',
      ...options,
      end() {
        done()
        ignoreClick()
        options.end?.()
      },
      tap() {
        done()
        options.tap?.()
      },
      cancel() {
        done()
        options.cancel?.()
      },
    })
  }
  root.onpointerdown = (e) => {
    if (dead || !e.isPrimary || stop || e.target.closest(controls) || e.button > 1) return
    const n = nodeAt(e.target),
      port = portAt(e.target)
    const rect = root.getBoundingClientRect()
    const start = toWorld(e.clientX, e.clientY, rect),
      zoom = viewport.zoom
    const local = (m) => ({
      x: start.x + (m.clientX - e.clientX) / zoom,
      y: start.y + (m.clientY - e.clientY) / zoom,
    })
    if (
      e.button === 1 ||
      space ||
      e.altKey ||
      (!n && e.pointerType === 'touch' && !e.target.closest('[data-edge]'))
    ) {
      e.preventDefault()
      const view = getViewport()
      root.classList.add('panning')
      session(e, {
        move: (m) =>
          camera({ x: view.x + m.clientX - e.clientX, y: view.y + m.clientY - e.clientY }, true),
        cancel: () => camera(view, true),
      })
      return
    }
    if (port != null) {
      if (!editable || !opt.onConnect || e.target.disabled) return
      if (source) {
        complete(n, port)
        return
      }
      beginConnection(n.id, port)
      if (!source) return
      const p = point(n, source.port)
      let hit
      session(e, {
        move(m) {
          if (!draft) {
            draft = graphConnection({ arrow: true })
            draft.classList.add('draft')
            wires.append(draft)
          }
          const under = document.elementFromPoint(m.clientX, m.clientY)
          const other = root.contains(under) ? nodeAt(under) : null
          const match = candidate(other, portAt(under))
          const q = match ? point(other, match.port) : local(m)
          hit = match ? { node: other, port: match.port.id } : null
          highlight(
            hit
              ? [...other.el.querySelectorAll('[data-port]')].find((b) => b.dataset.port === hit.port)
              : null,
          )
          const vertical = ['top', 'bottom'].includes(source.port.side)
          const bend = vertical ? (q.y - p.y) / 2 : (q.x - p.x) / 2
          if (source.port.direction === 'out') draft.setEndpoints(p.x, p.y, q.x, q.y, { vertical, bend })
          else draft.setEndpoints(q.x, q.y, p.x, p.y, { vertical, bend: -bend })
        },
        end() {
          if (!hit || !complete(hit.node, hit.port)) cancelConnection()
        },
        cancel: cancelConnection,
      })
      return
    }
    if (n) {
      if (!editable || n.locked || connecting) return
      const group = origins(n),
        before = selection.getSelection()
      let started = false
      session(e, {
        move(m) {
          if (!started) {
            started = true
            opt.onMoveStart?.(n.id)
            if (!selection.has(n.id)) select([n.id], true)
          }
          const p = local(m)
          move(group, p.x - start.x, p.y - start.y)
        },
        end: () => commit(group),
        tap: () => activate(n, e),
        cancel() {
          if (started) {
            move(group, 0, 0)
            select(before, true)
          }
        },
      })
      return
    }
    if (e.target.closest('[data-edge]')) return
    root.focus({ preventScroll: true })
    if (connecting) {
      cancelConnection()
      return
    }
    const before = selection.getSelection(),
      base = e.shiftKey ? before : []
    session(e, {
      move(m) {
        if (opt.multi === false) return
        select(selection.box(start, local(m), nodes.values(), base))
      },
      end() {
        selection.hide()
        opt.onSelectionChange?.(selection.getSelection())
      },
      tap() {
        select([], true)
        selectEdge(null, true)
      },
      cancel() {
        selection.hide()
        select(before)
      },
    })
  }
  root.onclick = (e) => {
    if (dead || e.target.closest(controls) || skipClick) return
    const edge = e.target.closest('[data-edge]')
    if (edge && edges.get(edge.dataset.edge)?.selectable !== false) {
      cancelConnection()
      selectEdge(edge.dataset.edge, true)
      return
    }
    const n = nodeAt(e.target)
    if (!n) return
    const port = portAt(e.target)
    if (port != null) {
      if (!e.detail) {
        if (source) complete(n, port)
        else beginConnection(n.id, port)
      }
      return
    }
    if (!e.detail || !editable || n.locked || connecting) activate(n, e)
  }
  root.onkeydown = (e) => {
    if (dead || e.target.closest(controls) || e.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      cancel()
      return
    }
    const edge = e.target.closest('[data-edge]')
    if (edge && ['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      selectEdge(edge.dataset.edge, true)
      return
    }
    if (e.target === root && e.code === 'Space') {
      space = true
      e.preventDefault()
      return
    }
    if (
      (e.key === 'Delete' || e.key === 'Backspace') &&
      editable &&
      chosen !== null &&
      opt.onDisconnect
    ) {
      e.preventDefault()
      opt.onDisconnect(chosen)
      return
    }
    const n = nodeAt(e.target)
    if (n && e.target === n.el.face && e.target.tagName !== 'BUTTON' && ['Enter', ' '].includes(e.key)) {
      e.preventDefault()
      activate(n, e)
      return
    }
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (n && delta && editable && !stop && !n.locked) {
      e.preventDefault()
      const group = origins(n),
        step = e.shiftKey ? 10 : 2
      opt.onMoveStart?.(n.id)
      move(group, delta[0] * step, delta[1] * step)
      commit(group)
    }
    if (e.target === root && e.key.toLowerCase() === 'f') fit()
  }
  root.onkeyup = (e) => {
    if (e.code === 'Space') space = false
  }
  root.onfocusout = () => {
    space = false
  }
  root.addEventListener(
    'wheel',
    (e) => {
      if (dead || !(e.ctrlKey || e.metaKey) || stop) return
      e.preventDefault()
      const rect = root.getBoundingClientRect()
      zoomBy(Math.exp(-e.deltaY * 0.002), e.clientX - rect.left, e.clientY - rect.top)
    },
    { passive: false },
  )
  function measure() {
    const w = root.clientWidth,
      h = root.clientHeight
    if (!w || !h || (w === viewport.width && h === viewport.height)) return
    viewport.width = w
    viewport.height = h
    opt.onResize?.(w, h)
    updateMap()
    if (opt.fitOnResize) fit()
  }
  const observer = new ResizeObserver(() => {
    if (!dead) measure()
  })
  observer.observe(root)
  setGraph({ nodes: opt.nodes ?? [], edges: opt.edges })
  select(opt.selected ?? selection.getSelection())
  camera(opt.viewport ?? {})
  return Object.assign(root, {
    setGraph,
    getViewport,
    setViewport: (next) => camera(next),
    fit,
    zoomBy,
    toWorld,
    measure,
    getNode: (id) => nodes.get(id)?.el,
    getEdge: (id) => edges.get(id)?.el,
    getPosition(id) {
      const n = nodes.get(id)
      return n ? { x: n.x, y: n.y } : undefined
    },
    getSelection: selection.getSelection,
    setSelection: (ids) => select(ids),
    getEdgeSelection: () => chosen,
    selectEdge: (id) => selectEdge(id),
    beginConnection,
    cancel,
    isConnecting: () => connecting,
    isDragging: () => !!stop,
    destroy() {
      dead = true
      root.inert = true
      cancel()
      observer.disconnect()
      mini?.destroy()
      clearTimeout(skipTimer)
    },
  })
}
