import { button, input, createScope } from '../src/standard/index.js'
import { sceneTree, propertyForm, viewport, workbench } from '../src/editor/index.js'

const scope = createScope()
const $ = (s) => document.querySelector(s)
const node = (tag) => document.createElement(tag)
// The host owns the document. The thumbnail is an elevation, with one SVG unit per 25 mm.
let model = [
  { id: 'west', name: '西厢', size: [5.2, 3.1], rise: 1.55, roof: '#568995', lamps: false, curve: 0.32 },
  { id: 'hall', name: '春和堂', size: [8, 4.25], rise: 2.4, roof: '#44aaa9', lamps: true, curve: 0.54 },
  { id: 'east', name: '东厢', size: [5.2, 3.1], rise: 1.55, roof: '#568995', lamps: false, curve: 0.32 },
]
let ids = ['hall']
const past = [],
  future = []
const drawing = $('#drawing').content.cloneNode(true)
const stage = drawing.querySelector('#elevations')
const layer = node('div')
layer.id = 'drawingLayer'
layer.append(drawing)
const canvas = scope.own(viewport({ content: layer, label: '正立面' }))
canvas.id = 'canvas'
const caption = node('small')
caption.textContent = '正立面　/　米'
canvas.append(caption)
const ns = 'http://www.w3.org/2000/svg'
function svg(parent, tag, props, text) {
  const el = document.createElementNS(ns, tag)
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, value)
  if (text) el.textContent = text
  parent.append(el)
  return el
}
// Keep the focusable roots stable throughout a scrub or keyboard edit.
const drawings = new Map(
  model.map((t) => {
    const g = svg(stage, 'g', {
      role: 'button',

      tabindex: 0,
      'data-viewport-control': '',
    })
    const choose = (e) =>
      select(
        e.ctrlKey || e.metaKey
          ? ids.includes(t.id)
            ? ids.filter((id) => id !== t.id)
            : [...ids, t.id]
          : [t.id],
      )
    g.onclick = choose
    g.onkeydown = (e) => {
      if (['Enter', ' '].includes(e.key)) {
        e.preventDefault()
        choose(e)
      }
    }
    return [t.id, g]
  }),
)
function draw(t) {
  const g = drawings.get(t.id),
    active = ids.includes(t.id)
  g.setAttribute('aria-pressed', active)
  g.replaceChildren()
  const w = t.size[0] * 20,
    h = t.size[1] * 40,
    r = t.rise * 40,
    up = t.curve * 40
  const rect = (x, y, width, height, fill, extra = {}) =>
    svg(g, 'rect', { x, y, width, height, fill, ...extra })
  const line = (d, stroke, width) =>
    svg(g, 'path', { d, fill: 'none', stroke, 'stroke-width': width, 'stroke-linejoin': 'round' })
  const top = -h - r - 20
  rect(-w - 39, top, 2 * w + 78, 12 - top, active ? '#a99dff0b' : 'transparent', {
    stroke: active ? '#b4a9ff' : 'none',
    'stroke-width': 1.5,
    'stroke-dasharray': '5 5',
    rx: 6,
  })
  rect(-w - 9, -16, w * 2 + 18, 16, '#9d91a0')
  rect(-w - 12, -19, 2 * w + 24, 6, '#e4ccc1')
  rect(-w, -h, 2 * w, h - 19, '#efd2ae')
  const bays = w > 130 ? 5 : 3,
    span = (w * 2) / bays
  for (let i = 0; i < bays; i++) {
    const x = -w + span * i,
      door = i === (bays - 1) / 2
    rect(x + 5, -h + 18, span - 10, h - (door ? 37 : 52), '#823f3a')
    rect(x + 9, -h + 23, span - 18, h - 74, 'url(#silk)')
    rect(x + 9, -h + 23, span - 18, h - 74, 'url(#lattice)')
    if (door) {
      rect(x + span / 2 - 2, -h + 23, 4, h - 42, '#783d38')
      for (const side of [-1, 1]) svg(g, 'circle', { cx: side * 5, cy: -45, r: 2.5, fill: '#ffdb91' })
    }
    rect(x - 4, -h, 8, h - 19, '#aa5044')
  }
  rect(w - 4, -h, 8, h - 19, '#aa5044')
  rect(-w - 10, -h, 2 * w + 20, 15, '#7e4040')
  rect(-w - 13, -h + 3, 2 * w + 26, 3, '#f2b762')
  for (let i = 0; i < 3; i++) rect(-span / 2 - 3 * i, -15 + 5 * i, span + 6 * i, 4, '#f1d8be')
  const roof =
    'M' +
    (-w - 29) +
    ' ' +
    (-h - up) +
    ' Q' +
    -w * 0.82 +
    ' ' +
    (-h + up * 0.27) +
    ' ' +
    -w * 0.67 +
    ' ' +
    (-h - r) +
    ' h' +
    w * 1.34 +
    ' Q' +
    w * 0.82 +
    ' ' +
    (-h + up * 0.27) +
    ' ' +
    (w + 29) +
    ' ' +
    (-h - up) +
    ' Q0 ' +
    (-h + up) +
    ' ' +
    (-w - 29) +
    ' ' +
    (-h - up) +
    'Z'
  for (const fill of [t.roof, 'url(#courses)', 'url(#tile)']) svg(g, 'path', { d: roof, fill })
  line(
    'M' + (-w - 29) + ' ' + (-h - up) + ' Q0 ' + (-h + up) + ' ' + (w + 29) + ' ' + (-h - up),
    '#19344b',
    8,
  )
  line(
    'M' +
      (-w - 29) +
      ' ' +
      (-h - up - 2) +
      ' Q0 ' +
      (-h + up - 2) +
      ' ' +
      (w + 29) +
      ' ' +
      (-h - up - 2),
    t.roof,
    4,
  )
  line('M' + (-w * 0.67 - 8) + ' ' + (-h - r - 6) + 'l8 6h' + w * 1.34 + 'l8 -6', t.roof, 6)
  if (t.lamps) for (const side of [-1, 1]) svg(g, 'use', { href: '#lamp', x: side * (w + 12), y: -h })
  const caption = t.name + ' · ' + t.size[0] + ' × ' + t.size[1] + ' m'
  g.setAttribute('aria-label', '选中 ' + caption)
  svg(g, 'text', { x: 0, y: 51, 'text-anchor': 'middle', fill: active ? '#d2caff' : '#a8a9be' }, caption)
}
function render(preview = []) {
  const rows = model.map((t) => preview.find((p) => p.id === t.id) ?? t)
  const width = rows.reduce((n, t) => n + 40 * t.size[0] + 90, 0)
  let left = -width / 2
  for (const t of rows) {
    const span = t.size[0] * 40 + 90
    drawings.get(t.id).setAttribute('transform', 'translate(' + (left + span / 2) + ' 0)')
    left += span
    if (!preview.length || preview.includes(t)) draw(t)
  }
  const frame = Math.max(1020, width + 26)
  stage.ownerSVGElement.setAttribute('viewBox', [-frame / 2, -360, frame, 520].join(' '))
}
function side(title) {
  const el = node('aside'),
    heading = node('div')
  heading.className = 'heading'
  heading.textContent = title
  el.setAttribute('aria-label', title)
  el.append(heading)
  return el
}
const left = side('场景层级'),
  right = side('属性')
const tree = scope.own(
  sceneTree({
    label: '建筑单体',
    multi: true,
    selected: ids,
    expanded: ['court'],
    onSelectionChange: select,
    items: [
      {
        id: 'court',
        label: '一进院落',
        selectable: false,
        children: model.map((t) => ({ id: t.id, label: t.name, hideAction: true })),
      },
    ],
  }),
)
const all = button({
  label: '全选',
  tone: 'plain',
  size: 'compact',
  onClick: () => select(model.map((t) => t.id)),
})
left.firstChild.append(all)
left.append(tree)
const form = scope.own(
  propertyForm({
    targets: [],
    groups: [
      {
        label: '体量',
        fields: [
          {
            key: 'size',
            label: '面阔 / 柱高',
            kind: 'vector',
            labels: ['X', 'Y'],
            step: 0.05,
            dragMode: 'relative',
            bounds: [
              { min: 3, max: 8.6 },
              { min: 2.5, max: 5 },
            ],
          },
          { key: 'rise', label: '举高', kind: 'slider', min: 1, max: 3, step: 0.05, unit: ' m' },
          { key: 'curve', label: '起翘', kind: 'slider', min: 0, max: 0.85, step: 0.01, unit: ' m' },
        ],
      },
      {
        label: '外观',
        fields: [
          { key: 'roof', label: '瓦色', kind: 'color' },
          { key: 'lamps', label: '悬挂灯笼', kind: 'toggle' },
        ],
      },
    ],
    onChange: (key, value, target, targets) => render(targets),
    onMutation: ({ targets }) => {
      past.push(model)
      future.length = 0
      model = model.map((t) => targets.find((v) => v.id === t.id) ?? t)
      syncHistory()
    },
  }),
)
const search = scope.own(
  input({
    label: '搜索属性',
    placeholder: '搜索属性',
    type: 'search',
    size: 'compact',
    onChange: (q) => form.setFilter(q),
  }),
)
const empty = node('p')
empty.textContent = '在画布或层级中选择建筑'
right.append(search, form, empty)
function select(next) {
  form.cancelEdit()
  ids = next
  tree.setSelection(ids)
  form.setTargets(model.filter((t) => ids.includes(t.id)))
  empty.hidden = !!ids.length
  $('output').textContent = ids.length
    ? '已选 ' + ids.length + ' 座　/　共 ' + model.length + ' 座'
    : '未选择建筑'
  render()
}
function historyStep(from, to) {
  form.cancelEdit()
  if (!from.length) return
  to.push(model)
  model = from.pop()
  select(ids)
  syncHistory()
}
const undo = button({
  label: '撤销',
  size: 'compact',
  tone: 'plain',
  onClick: () => historyStep(past, future),
})
const redo = button({
  label: '重做',
  size: 'compact',
  tone: 'plain',
  onClick: () => historyStep(future, past),
})
function syncHistory() {
  undo.disabled = !past.length
  redo.disabled = !future.length
}
const bench = scope.own(
  workbench({
    main: canvas,
    left,
    right,
    sizes: { left: 218, right: 332 },
    onLayoutChange() {
      for (const [key, trigger] of Object.entries(switches)) {
        trigger.setAttribute('aria-pressed', String(!bench.isCollapsed(key)))
      }
    },
    labels: { left: '层级宽度', right: '属性宽度' },
  }),
)
const actions = node('nav')
const panel = (key, icon, label) =>
  button({
    label,
    icon,
    iconOnly: true,
    size: 'compact',
    tone: 'quiet',
    onClick: (e) => {
      e.currentTarget.focus({ preventScroll: true })
      bench.toggle(key)
    },
  })
const switches = {
  left: panel('left', 'leftPanel', '层级'),
  right: panel('right', 'rightPanel', '属性栏'),
}
actions.append(switches.left, undo, redo, switches.right)
$('header').append(actions)
$('main').append(bench)
document.addEventListener(
  'keydown',
  (e) => {
    if (
      e.isComposing ||
      e.defaultPrevented ||
      e.target.closest('input,select,textarea,[contenteditable],dialog,.morsFloat')
    )
      return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      ;(e.shiftKey ? redo : undo).click()
    } else if (e.key === 'Escape') select([])
  },
  { signal: scope.signal },
)
window.addEventListener('pagehide', (event) => {
  if (!event.persisted) scope.destroy()
})
select(ids)
syncHistory()
