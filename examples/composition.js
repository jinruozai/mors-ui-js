import * as ui from '../src/standard/index.js'
import * as game from '../src/game/index.js'
import * as editor from '../src/editor/index.js'

// Project state belongs to the application. Controls only edit one view of it.
const sprites = ['gem', 'moon', 'planet', 'bolt']
const names = ['Crystal', 'Moon', 'Planet', 'Starbolt']
const defaults = () => ({ position: [0, 0], angle: 0, scale: 100, visible: true, power: 70 })
const state = Object.fromEntries(sprites.map((id) => [id, defaults()]))
let active = sprites[0]
const output = editor.consolePanel({ label: '输出台', clearLabel: '清空' })
const sprite = document.querySelector('#sprite')
const power = game.meter({ label: '能量', value: 70 })
const caption = document.createElement('h2')
const scene = editor.sceneTree({
  label: '场景树',
  value: active,
  expanded: ['world'],
  items: [
    {
      id: 'world',
      label: 'World',
      selectable: false,
      children: sprites.map((id, i) => ({ id, label: names[i] })),
    },
  ],
  onChange: select,
  onVisibilityChange(id, visible) {
    state[id].visible = visible
    select(id)
  },
})
const files = editor.fileTree({
  label: '文件树',
  value: active,
  expanded: ['assets'],
  items: [
    {
      id: 'assets',
      label: 'res://',
      selectable: false,
      children: sprites.map((id) => ({ id, label: id + '.svg' })),
    },
  ],
  onChange: select,
})
const inspector = editor.inspector({
  groups: [
    {
      label: '变换',
      fields: [
        { key: 'position', kind: 'vector', label: '位置', min: -100, max: 100, step: 1, precision: 2 },
        { key: 'angle', kind: 'slider', label: '旋转', min: -180, max: 180, unit: '°' },
        { key: 'scale', kind: 'slider', label: '缩放', min: 30, max: 180, unit: '%' },
      ],
    },
    {
      label: '显示',
      fields: [
        { key: 'visible', kind: 'toggle', label: '可见' },
        { key: 'power', kind: 'slider', label: '能量', unit: '' },
      ],
    },
  ],
  value: state[active],
  onChange(key, value) {
    state[active][key] = value
    paint()
  },
  onCommit(key, value) {
    output.log(active + ' · ' + key + ' = ' + value)
  },
})
let offset = [0, 0],
  time = 0,
  keys = [0, 0.5, 1, 1.5, 2]
function elevation(seconds) {
  const heights = [0, 22, 0, -22, 0]
  const i = keys.findIndex((t) => t >= seconds)
  if (i < 1) return 0
  const progress = (seconds - keys[i - 1]) / (keys[i] - keys[i - 1])
  return heights[i - 1] + ((heights[i] - heights[i - 1]) * (1 - Math.cos(Math.PI * progress))) / 2
}
function paint() {
  const item = state[active]
  const [x, y] = item.position
  const lift = elevation(time)
  sprite.style.transform =
    'translate(' +
    (x + offset[0] * 56) +
    'px,' +
    (y + offset[1] * 56 - lift) +
    'px) rotate(' +
    item.angle +
    'deg) scale(' +
    item.scale / 100 +
    ')'
  sprite.style.visibility = item.visible ? 'visible' : 'hidden'
  power.setValue(item.power)
  scene.setVisible(active, item.visible)
}
function select(id) {
  active = id
  caption.textContent = names[sprites.indexOf(id)]
  sprite.querySelector('use').setAttribute('href', '#' + id)
  scene.setValue(id)
  files.setValue(id)
  inspector.setValue(state[id])
  paint()
  output.log('选中 ' + caption.textContent)
}
const stick = game.joystick({
  label: '偏移预览',
  onChange(value) {
    offset = value
    paint()
  },
})
const pulse = game.ability({
  label: '充能',
  cooldown: 1200,
  onUse() {
    const item = state[active]
    item.power = item.power >= 100 ? 0 : Math.min(100, item.power + 10)
    inspector.setValue({ power: item.power })
    paint()
    output.log('能量 ' + item.power)
  },
})
const track = editor.timeline({
  duration: 2,
  tracks: [{ label: '升降', keys }],
  onChange(value) {
    time = value
    paint()
  },
  onKeyChange(_, index, seconds, next) {
    keys = next
    paint()
    output.log('关键帧 ' + index + ' 移至 ' + seconds + ' s')
  },
})
const reset = ui.button({
  label: '重置属性',
  size: 'compact',
  icon: 'reload',
  onClick() {
    state[active] = defaults()
    select(active)
  },
})
function mount(id, title, ...children) {
  const host = document.getElementById(id)
  if (title) {
    const heading = document.createElement('h2')
    heading.textContent = title
    host.append(heading)
  }
  host.append(...children)
}
mount(
  'objects',
  '资源',
  ui.tabs({
    label: '资源类型',
    items: [
      { label: '场景树', value: 'scene', content: scene },
      { label: '文件树', value: 'files', content: files },
    ],
  }),
)
mount('properties', null, caption, inspector, reset)
mount('view', null, power, stick, pulse)
mount('output', '输出台', output)
mount(
  'motion',
  '动画预览',
  track,
  ui.button({
    label: '回到起点',
    size: 'compact',
    tone: 'quiet',
    onClick() {
      time = 0
      track.setValue(0)
      paint()
    },
  }),
)
select(active)
