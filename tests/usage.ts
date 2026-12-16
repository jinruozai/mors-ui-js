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
