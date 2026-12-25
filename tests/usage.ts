import { standard, game, editor } from 'mors-ui-js'
import { tree, type TreeItem } from 'mors-ui-js/standard'
import { sceneTree, inspector } from 'mors-ui-js/editor'
import { meter } from 'mors-ui-js/game'
const items: TreeItem[] = [{ id: 'root', label: 'Root', children: [{ id: 'moon', label: 'Moon' }] }]
const scene = sceneTree({ items, onVisibilityChange: (id, visible) => console.log(id, visible) })
const simple = tree({ items, onChange: (id) => scene.setValue(id) })
const panel = inspector({
  groups: [{ label: 'Transform', fields: [{ key: 'pos', kind: 'vector', label: 'Position' }] }],
})
panel.setValue({ pos: [4, 6] })
const position = standard.vectorInput({ value: [4, 6] })
position.setMixed([true, false])
position.setMixed([])
standard.button({ label: 'Reset', tone: 'plain', size: 'compact' })
const button = standard.button({ label: 'Add', onClick: () => simple.setFilter('') })
const graph = editor.timeline({ duration: 5, tracks: [] })
const hud = meter({ label: 'HP' })
document.body.append(standard.stack([scene, simple, panel, button, game.joystick(), graph, hud]))
// @ts-expect-error key collisions require string IDs
tree({ items: [{ id: 1, label: 'Invalid' }] })

const viewport = tree<TreeItem>({
  items,
  virtual: true,
  height: 160,
  multi: true,
  relationshipLines: 'selected',
  loadChildren: async (item, signal) => (signal.aborted ? [] : (item.children ?? [])),
  onSelectionChange: (ids) => scene.setSelection(ids),
  onDrop: (target, position, source) => console.log(target.label, position, source.label),
})
viewport.reveal('moon')
viewport.destroy()
const formatted: number = standard.numberInput({ percent: true, value: 0.73 }).getValue()
standard.input({ type: 'date', min: '2026-01-01' })
standard.button({ off: { label: 'Play' }, on: { label: 'Pause' } }).setValue(true)
standard.colorInput({ inline: true, value: '#ffbb66', onCancel: () => {} }).destroy()
const color: number[] = standard
  .colorInput({ valueKind: 'vector', valueScale: 1, alpha: true, value: [1, 0.1, 0.4, 1] })
  .getValue()
const modes = standard.choiceMenu({ options: [{ value: 4, label: 'Four' }] })
modes.setValue(5)
const array = standard.arrayInput({ value: [{ name: 'A' }], createItem: () => ({ name: 'B' }) })
array.insert({ name: 'C' })
standard.dictInput({ value: { a: 1, b: 2 }, createValue: () => 3 })
standard.structInput({
  value: { hp: 10 },
  fields: [
    { key: 'hp', render: (value, write) => standard.numberInput({ value, onChange: (v) => write(v) }) },
  ],
})
const grid = editor.dataGrid({
  rows: [{ hp: 10 }],
  columns: [{ key: 'hp', label: 'HP', parse: Number }],
  onCommit: (rows, edits) => console.log(rows[0].hp, edits[0].previous),
})
grid.select(0, 0)
grid.destroy()
editor.propertyForm({
  targets: [{ stats: { hp: 1 } }],
  groups: [
    { label: 'Stats', fields: [{ kind: 'number', key: 'hp', path: ['stats', 'hp'], label: 'HP' }] },
  ],
  onMutation: ({ previous }) => console.log(previous),
})
const entries = [{ id: '1', label: 'One', path: 'res://1' }]
const files = editor.fileBrowser({ entries, multi: true, onOpen: (entry) => console.log(entry.path) })
const field = editor.resourceField({ items: entries, accept: (entry) => entry.path.endsWith('1') })
const dock = editor.dockLayout({
  panes: [
    { id: 'files', label: 'Files', content: files },
    { id: 'picker', label: 'Picker', content: field, side: 1 },
  ],
})
dock.setLayout(dock.getLayout())

const nodes: editor.GraphNode[] = [{ id: 'idle', label: 'Idle', x: 64, y: 80 }]
const view = editor.graphCanvas({
  nodes,
  controls: true,
  selection: editor.graphSelection(),
  onMoveEnd: (changes) => changes.forEach(({ id, x }) => console.log(id, x)),
  onConnect: (edge) => console.log(edge.fromPort, edge.toPort),
})
view.setGraph({ nodes, edges: [] })
view.setViewport({ zoom: 1.5 })
view.getNode('idle')?.setSelected(true)
const states = editor.stateGraph({ nodes: [], onStart: () => console.log('start') })
states.setData({ nodes: [{ id: 'idle', label: 'Idle', x: 0.5, y: 0.5 }] })
states.showTransition('next', 250)
const shader = editor.shaderGraph({ nodes, onEdgesChange: (edges) => console.log(edges.length) })
shader.getEdges()
editor.blendTree({ nodes }).destroy()
editor.behaviorTree({ nodes }).destroy()
editor.timelineTrack({
  label: 'X',
  duration: 1,
  keys: [0, 0.5],
  onCommit: (_, t, keys) => console.log(t, keys),
})
editor.graphConnection().setEndpoints(0, 0, 32, 64, { vertical: true })
// @ts-expect-error direction must be in or out
editor.graphPort({ id: 'pose', direction: 'left' })

const stage = editor.viewport({
  content: document.createElement('div'),
  onChange: (view) => console.log(view.zoom),
})
const work = editor.workbench({
  main: stage,
  left: scene,
  right: panel,
  bottom: graph,
  sizes: { left: 240 },
})
work.setLayout(work.getLayout())
work.setCollapsed('bottom', true)
stage.zoomBy(1.2)
stage.destroy()
work.destroy()

import { confirmAction } from 'mors-ui-js/standard'
void confirmAction({ message: 'Apply?', accept: 'Apply', cancel: 'Cancel' })
import { signal, computed, batch, createScope } from 'mors-ui-js/state'
const lifetime = createScope()
const width = signal(5),
  unit = signal('m')
const caption = computed([width, unit], (n, s) => n.toFixed(1) + s.toUpperCase())
caption.subscribe((v) => console.log(v.toLowerCase()), { signal: lifetime.signal, immediate: true })
batch(() => {
  width.set(6)
  unit.set('cm')
})
const sizeForm = lifetime.own(
  editor.propertyForm({
    groups: [
      {
        label: 'Size',
        fields: [
          {
            kind: 'vector',
            label: 'Dimensions',
            key: 'size',
            dragMode: 'relative',
            onEdit: (event) => console.log(event.source, event.index),
          },
        ],
      },
    ],
    onChange: (key, v, first, targets) => console.log(targets.length),
  }),
)
sizeForm.cancelEdit()
lifetime.destroy()

const editingTabs = standard.tabs({
  label: 'Views',
  items: [{ value: 'outline', label: 'Outline', content: () => standard.input({ value: 'draft' }) }],
})
editingTabs.cancelEdit()
editingTabs.destroy()
standard.input({ value: 'draft' }).setValue('final')
standard.textarea().cancelEdit()
standard.check().setValue(false)
standard.radioGroup({ options: ['a', 'b'] }).getValue()
standard.tagInput().setValue(['wood'])
editor
  .propertyForm({
    targets: [],
    groups: [
      {
        label: 'Appearance',
        fields: [{ key: 'light', kind: 'color', label: 'Color', visibleWhen: (t) => t.lit === true }],
      },
    ],
  })
  .destroy()
standard.setTheme(document.body, 'jade', { '--mors-curve-height': '200px' })
standard.setLocale('en', { snap: 'Snap to guides' })
const profile = editor.curveEditor({
  value: [
    { x: 0, y: 0, segment: 'bezier', out: [0.2, 0.1] },
    { x: 1, y: 1 },
  ],
  snap: true,
  onEdit: (event) => console.log(event.phase),
})
profile.selectPoint(1)
editor.curvePath(profile.getValue(), (x, y) => [x * 100, 100 - y * 100])
const savedDock: editor.DockState = dock.getLayout()
dock.move('tree', 'props', 'bottom')
dock.floatPane('props', { x: 5 })
dock.setLayout(savedDock)
editor.propertyField({ label: 'Profile', kind: 'curveEditor', value: profile.getValue() })
