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
