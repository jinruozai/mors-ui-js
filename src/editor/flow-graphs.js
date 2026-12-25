import { msg } from '../standard/locale.js'
import { graphCanvas } from './graph.js'
import { portsFor } from './graph-parts.js'

// Compile once per topology change. Moving nodes or the camera does not re-run graph validation.
function compile(data, mode) {
  const nodes = data.nodes.map((n) => ({
    ...n,
    ports: portsFor({
      ...n,
      ports: n.ports ?? [
        { id: 'in', direction: 'in', label: msg('in'), side: mode === 'behavior' ? 'top' : 'left' },
        {
          id: 'out',
          direction: 'out',
          label: msg('out'),
          side: mode === 'behavior' ? 'bottom' : 'right',
        },
      ],
    }),
  }))
  const entries = new Map(
    nodes.map((n) => [n.id, { node: n, inputs: new Set(), next: [], indegree: 0 }]),
  )
  function inspect(link) {
    const a = entries.get(link.from),
      b = entries.get(link.to)
    if (!a || !b || a === b) return
    const out = a.node.ports.find(
      (p) => p.direction === 'out' && (link.fromPort == null || p.id === link.fromPort),
    )
    const input = b.node.ports.find(
      (p) => p.direction === 'in' && (link.toPort == null || p.id === link.toPort),
    )
    if (!out || !input || b.inputs.has(input.id) || (mode === 'behavior' && b.indegree)) return
    const fallback = mode === 'blend' ? 'pose' : undefined
    const from = out.type ?? fallback,
      to = input.type ?? fallback
    if (mode !== 'behavior' && from && to && from !== to) return
    return { a, b, input, out }
  }
  const edges = (data.edges ?? []).map((e) => {
    const match = inspect(e)
    if (!match) throw new RangeError('Incompatible or occupied input: ' + e.id)
    const { a, b, input, out } = match
    a.next.push(b)
    b.inputs.add(input.id)
    b.indegree++
    return { ...e, fromPort: out.id, toPort: input.id }
  })
  // Topological order also gives a constant-time fast path for forward connections.
  const queue = []
  for (const e of entries.values()) {
    e.pending = e.indegree
    if (!e.pending) queue.push(e)
  }
  for (let i = 0; i < queue.length; i++) {
    queue[i].order = i
    for (const next of queue[i].next) if (!--next.pending) queue.push(next)
  }
  if (queue.length !== nodes.length) throw new RangeError('Graph must be acyclic')
  function accepts(link) {
    const match = inspect(link)
    if (!match) return false
    const { a, b } = match
    if (a.order < b.order) return true
    const stack = [b],
      seen = new Set(stack)
    while (stack.length) {
      const item = stack.pop()
      for (const next of item.next) {
        if (next === a) return false
        if (!seen.has(next) && next.order < a.order) {
          seen.add(next)
          stack.push(next)
        }
      }
    }
    return true
  }
  return { nodes, edges, entries, accepts }
}
function flowGraph(opt, mode) {
  let model = compile(opt, mode),
    serial = 0
  const view = graphCanvas({
    fitOnResize: true,
    ...opt,
    nodes: model.nodes,
    edges: model.edges,
    onMoveEnd(changes) {
      for (const n of changes) Object.assign(model.entries.get(n.id).node, n)
      opt.onMoveEnd?.(changes)
    },
    canConnect: (edge) => model.accepts(edge) && opt.canConnect?.(edge) !== false,
    onConnect(link) {
      let id
      do {
        id = 'link-' + ++serial
      } while (view.getEdge(id))
      edit([...model.edges, { ...link, id }])
      view.selectEdge(id)
    },
    onDisconnect(id) {
      edit(model.edges.filter((edge) => edge.id !== id))
    },
  })
  const apply = view.setGraph
  function setGraph(data) {
    const next = compile(data, mode)
    apply(next)
    model = next
  }
  const getEdges = () => model.edges.map((e) => ({ ...e }))
  function edit(edges) {
    setGraph({ nodes: model.nodes, edges })
    opt.onEdgesChange?.(getEdges())
  }
  return Object.assign(view, { getEdges, setGraph })
}
export const blendTree = (options) => flowGraph(options, 'blend')
export const shaderGraph = (options) => flowGraph(options, 'shader')
export const behaviorTree = (options) => flowGraph(options, 'behavior')
