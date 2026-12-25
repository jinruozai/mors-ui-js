import { msg } from '../standard/locale.js'
import { element, icon, bounded } from '../core.js'
import { graphCanvas } from './graph.js'
import { stateNode } from './graph-parts.js'

// The public state graph uses normalized coordinates. The underlying canvas uses pixels.
export function stateGraph(opt) {
  let data = opt,
    value = opt.value ?? opt.nodes[0]?.id
  let autoView = true
  let width = 1,
    height = 1,
    progress = 0,
    active,
    bar
  let layout = new Map()
  const canvas = graphCanvas({
    label: opt.label || msg('states'),
    controls: opt.controls,
    minimap: opt.minimap,
    readOnly: opt.readOnly,
    height: opt.height,
    autoSide: true,
    multi: opt.multi,
    onConnectionChange: opt.onConnectionChange,
    onConnect: opt.onConnect,
    canConnect: opt.canConnect,
    onDisconnect: opt.onDisconnect,
    onEdgeChange: opt.onEdgeChange,
    onMoveStart: opt.onMoveStart,
    onSelectionChange: opt.onSelectionChange,
    onResize: reflow,
    onViewportChange(view) {
      autoView = false
      opt.onViewportChange?.(view)
    },
    onChange(id) {
      if (id === data.entry?.id) {
        opt.onStart?.()
        return
      }
      setValue(id)
      opt.onChange?.(id)
    },
    constrain(id, p) {
      const node = layout.get(id)
      return {
        x: bounded(p.x, node.width / 2 + 4, width - node.width / 2 - 4),
        y: bounded(p.y, node.height / 2 + 4, height - node.height / 2 - 4),
      }
    },
    onMoveEnd(changes) {
      const normalized = changes.map(({ id, x, y }) => ({ id, x: x / width, y: y / height }))
      for (const n of normalized) {
        Object.assign(layout.get(n.id), n)
        opt.onMove?.(n.id, { x: n.x, y: n.y })
      }
      opt.onMoveEnd?.(normalized)
    },
    renderNode(n) {
      if (n.entry) {
        const face = stateNode({ label: n.label })
        face.classList.add('morsStartNode')
        return face
      }
      const title = element('span', 'morsNodeTitle'),
        name = element('span')
      name.textContent = n.label
      if (n.icon) title.append(icon(n.icon))
      title.append(name)
      const content = [title]
      if (n.detail != null) {
        const line = element('small')
        line.textContent = n.detail
        content.push(line)
      }
      content.push(element('i', 'morsNodeProgress'))
      return stateNode({ label: n.label, content })
    },
  })
  function setProgress(v) {
    progress = bounded(v, 0, 1)
    if (bar) bar.style.transform = 'scaleX(' + progress + ')'
  }
  function setValue(id) {
    if (!layout.has(id)) {
      if (!layout.size) {
        active = null
        bar = null
      }
      return
    }
    const ids = canvas.getSelection()
    if (value !== id && ids.length === 1 && ids[0] !== id) canvas.setSelection([])
    if (bar) bar.style.transform = 'scaleX(0)'
    active?.classList.remove('active')
    value = id
    active = canvas.getNode(id)
    active?.classList.add('active')
    bar = active?.querySelector('.morsNodeProgress')
    setProgress(progress)
  }
  function reflow(w, h) {
    const compact = w < 810
    const detailed = data.nodes.some((n) => n.detail != null)
    width = Math.max(w, detailed ? 430 : 230) * (data.extent ?? 1)
    height = h
    const nodes = []
    if (data.entry)
      nodes.push({
        ...data.entry,
        entry: true,
        locked: true,
        width: compact ? 52 : 72,
        height: compact ? 28 : 34,
        x: compact ? 34 : 54,
        y: compact ? 28 : height / 2,
        ports: [{ id: 'out', direction: 'out', disabled: true }],
        color: '#85e5bd',
      })
    for (const n of layout.values()) {
      n.width =
        n.size?.width ?? (detailed ? (compact ? 80 : 138) : Math.min(106, Math.max(62, w * 0.22)))
      n.height = n.size?.height ?? (detailed ? (compact ? 54 : 66) : 40)
      nodes.push({
        ...n,
        x: bounded(n.x * width, n.width / 2 + 2, width - n.width / 2 - 2),
        y: bounded(n.y * height, n.height / 2 + 2, height - n.height / 2 - 2),
        revision: n.detail,
      })
    }
    const edges = (data.edges ?? []).map((edge, i) =>
      Array.isArray(edge) ? { id: String(i), from: edge[0], to: edge[1] } : edge,
    )
    if (data.entry)
      edges.unshift({
        id: '__entry',
        from: data.entry.id,
        to: data.entry.to,
        selectable: false,
        color: '#82e0b8',
      })
    canvas.setGraph({ nodes, edges })
    canvas.classList.toggle('morsGraphCompact', compact)
    if (autoView) {
      const zoom = Math.min(1, w / (detailed ? 430 : 230))
      setViewport({ zoom, x: 0, y: ((1 - zoom) * h) / 2 })
    }
    setValue(value)
  }
  function setData(next) {
    const fresh = new Map()
    for (const n of next.nodes) {
      if (fresh.has(n.id)) throw new TypeError('Duplicate state ID')
      fresh.set(n.id, { ...n })
    }
    const previous = { data, layout, value, width, height }
    data = next
    layout = fresh
    if (!layout.has(value)) value = data.nodes[0]?.id
    const view = canvas.getViewport()
    try {
      reflow(view.width || 520, view.height || opt.height || 210)
    } catch (error) {
      ;({ data, layout, value, width, height } = previous)
      throw error
    }
  }
  let flow, timer
  function showTransition(id, duration = 0) {
    clearTimeout(timer)
    flow?.classList.remove('flow')
    flow = canvas.getEdge(id)
    if (flow && duration > 0) {
      flow.classList.add('flow')
      timer = setTimeout(() => flow?.classList.remove('flow'), duration)
    }
  }
  const destroy = canvas.destroy
  const setViewport = canvas.setViewport
  setData(opt)
  canvas.setSelection(value == null ? [] : [value])
  return Object.assign(canvas, {
    setData,
    setProgress,
    setValue,
    getValue: () => value,
    showTransition,
    setViewport(view) {
      setViewport(view)
      autoView = false
    },
    getStatePosition(id) {
      const n = layout.get(id)
      return n ? { x: n.x, y: n.y } : undefined
    },
    destroy() {
      clearTimeout(timer)
      destroy()
    },
  })
}
