// The same functions render the examples and provide the copyable source.
export const sections = [
  [
    'standard',
    '数据展示',
    [
      ['tree', '树视图', '按层级浏览、筛选和选择节点。试试展开分支，或用方向键移动，按 Enter 选择。'],
      [
        'progress',
        '进度条',
        '显示已完成的百分比。用 paintProgress 更新已有节点。',
        () => {
          const bar = ui.progress({ label: '正在载入资源', value: 72 })
          return ui.stack([bar, ui.button({ label: '完成', onClick: () => ui.paintProgress(bar, 100) })])
        },
      ],
      [
        'icon',
        '图标',
        '支持内置线性图标和页面内的 SVG symbol。',
        () =>
          ui.row(
            ['layers', 'cube', 'folder', 'file', 'link', 'star', 'eye'].map((name) => ui.icon(name)),
            { gap: 16 },
          ),
      ],
    ],
  ],
  [
    'standard',
    '操作与选择',
    [
      [
        'button',
        '按钮',
        '使用层级、尺寸和状态组合主操作、工具按钮和危险操作。',
        () =>
          ui.row(
            [
              ui.button({ label: '保存', tone: 'primary', icon: 'save' }),
              ui.button({ label: '预览', icon: 'play', pressed: false }),
              ui.button({ label: '删除', tone: 'danger', icon: 'remove' }),
            ],
            { wrap: true },
          ),
      ],
      [
        'toggle',
        '开关',
        '用于立即生效的二选一设置。',
        () => ui.toggle({ label: '环境音效', value: true, onChange: console.log }),
      ],
      ['check', '复选框', '独立的布尔选项。', () => ui.check({ label: '显示辅助线', value: true })],
      [
        'radioGroup',
        '单选组',
        '从一组互斥的选项中选择一项。',
        () => ui.radioGroup({ label: '渲染质量', options: ['低', '中', '高'], value: '高' }),
      ],
      [
        'segment',
        '分段选择',
        '在少量选项之间切换，可使用左右方向键。',
        () => ui.segment({ label: '坐标空间', options: ['局部', '父级', '世界'] }),
      ],
      [
        'select',
        '下拉选择',
        '调用平台原生下拉菜单。',
        () => ui.select({ label: '输出设备', options: ['系统默认', '扬声器', '耳机'] }),
      ],
      [
        'combobox',
        '搜索选择',
        '输入关键词筛选，使用方向键和回车选中，Esc 取消。',
        () =>
          ui.combobox({
            label: '节点',
            options: ['Node2D', 'Sprite2D', 'Camera2D', 'AnimationPlayer', 'AnimationTree'],
            value: 'Sprite2D',
          }),
      ],
    ],
  ],
  [
    'standard',
    '输入与数值',
    [
      [
        'input',
        '文本输入',
        '支持普通文本、搜索和原生输入类型。',
        () => ui.input({ label: '名称', placeholder: '输入角色名' }),
      ],
      [
        'textarea',
        '多行文本',
        '用于描述、备注和长文本。',
        () => ui.textarea({ label: '备注', rows: 4, placeholder: '描述这个场景…' }),
      ],
      [
        'tagInput',
        '标签输入',
        '回车添加标签，空输入时退格删除。',
        () => ui.tagInput({ label: '分组', value: ['Hero', 'Player'] }),
      ],
      [
        'numberInput',
        '数值编辑',
        '在数字上左右拖动，单击输入。Shift 加速，Ctrl 或 ⌘ 微调，Esc 取消。',
        () =>
          ui.numberInput({
            label: '曝光',
            min: -5,
            max: 5,
            value: 1.25,
            step: 0.01,
            precision: 3,
            suffix: 'EV',
            onCommit: console.log,
          }),
      ],
      [
        'vectorInput',
        '向量坐标',
        '轴名和数字都可横拖。联动按钮可保持各轴比例。',
        () =>
          ui.vectorInput({
            label: '缩放',
            size: 'compact',
            value: [1, 1.5, 2],
            linked: true,
            step: 0.01,
            precision: 2,
          }),
      ],
      [
        'slider',
        '滑杆',
        '拖动滑杆、名称或读数。通过方向和数值框参数适配不同面板。',
        () =>
          ui.stack([
            ui.slider({ label: '主音量', value: 65 }),
            ui.slider({
              label: '旋转',
              size: 'compact',
              boxed: true,
              unit: '°',
              min: -180,
              max: 180,
              value: 45,
            }),
          ]),
      ],
      [
        'rangeSlider',
        '双端滑杆',
        '设定上下限。两个端点和读数都可独立调整。',
        () => ui.rangeSlider({ label: '可见距离', value: [16, 72], unit: ' m' }),
      ],
      [
        'colorInput',
        '颜色',
        '使用系统拾色器编辑 RGB 颜色。',
        () => ui.colorInput({ label: '强调色', value: '#b5a7ff' }),
      ],
    ],
  ],
  [
    'standard',
    '布局与浮层',
    [
      [
        'panel',
        '面板',
        '将任意 DOM 节点装入面板容器。',
        () =>
          ui.panel(
            [
              ui.toggle({ label: '环境音效', value: true }),
              ui.slider({ label: '音量', value: 72 }),
              ui.button({ label: '应用', tone: 'primary' }),
            ],
            { gap: 12 },
          ),
      ],
      [
        'row',
        '横排',
        '适合按钮组或行内表单。',
        () =>
          ui.row([ui.button({ label: '取消' }), ui.button({ label: '应用', tone: 'primary' })], {
            gap: 12,
          }),
      ],
      [
        'stack',
        '纵排',
        '通过 gap 控制子项间距。',
        () => ui.stack([ui.input({ placeholder: '名称' }), ui.textarea({ placeholder: '描述' })]),
      ],
      [
        'toolbar',
        '工具栏',
        '使用左右方向键在工具按钮之间移动焦点。',
        () =>
          ui.toolbar(
            ['play', 'pause', 'save', 'reload'].map((icon) =>
              ui.button({ icon, label: icon, iconOnly: true, tone: 'quiet' }),
            ),
            { label: '播放控制' },
          ),
      ],
      [
        'split',
        '分栏',
        '拖动分隔线，或聚焦后按方向键改变比例。',
        () => ui.split(ui.panel(['资源']), ui.panel(['预览']), { value: 40 }),
      ],
      [
        'tabs',
        '标签页',
        '延迟创建标签内容并保留已经编辑过的表单。',
        () =>
          ui.tabs({
            label: '设置',
            items: [
              { label: '画面', value: 'video', content: () => ui.toggle({ label: '全屏' }) },
              { label: '声音', value: 'audio', content: () => ui.slider({ label: '音量', value: 50 }) },
            ],
          }),
      ],
      [
        'disclosure',
        '折叠面板',
        '原生 details 容器，可以嵌入任意内容。',
        () =>
          ui.disclosure({
            label: '变换',
            children: [ui.vectorInput({ value: [10, 20], label: '位置', size: 'compact' })],
          }),
      ],
      [
        'dialog',
        '对话框',
        '原生模态对话框支持键盘关闭和焦点恢复。',
        () => {
          const modal = ui.dialog({
            label: '保存设置',
            content: '设置只在当前预览中生效。',
            actions: [ui.button({ label: '确定', onClick: () => modal.close() })],
          })
          return ui.row([ui.button({ label: '打开对话框', onClick: () => modal.showModal() }), modal])
        },
      ],
    ],
  ],
  [
    'game',
    '游戏交互',
    [
      [
        'lensTabs',
        '透镜标签',
        '在底板内滑动的高光标记。支持鼠标和方向键切换。',
        () =>
          game.lensTabs({
            label: '模式',
            items: [
              { value: 'explore', label: '探索', icon: 'star' },
              { value: 'assets', label: '资源', icon: 'cube' },
              { value: 'map', label: '地图', icon: 'layers' },
              { value: 'items', label: '背包', icon: 'folder' },
            ],
          }),
      ],
      [
        'joystick',
        '虚拟摇杆',
        '拖动或使用方向键，松手回到中心。输出为单位圆内的二维向量。',
        () => game.joystick({ label: '移动', onChange: console.log }),
      ],
      [
        'ability',
        '冷却按钮',
        '点击释放，冷却中锁定重复操作。',
        () => game.ability({ label: '星闪', cooldown: 2400, onUse: () => console.log('Star') }),
      ],
      [
        'meter',
        '状态条',
        '外部通过 setValue 更新状态，控件只负责显示。',
        () => {
          const hp = game.meter({ label: '生命值', value: 72, max: 100 })
          return ui.stack([hp, ui.button({ label: '恢复', onClick: () => hp.setValue(100) })])
        },
      ],
      [
        'slide',
        '滑动确认',
        '拖动滑块完成确认，也可通过键盘触发。',
        () => game.slide({ label: '滑动进入', done: '已进入', onConfirm: () => console.log('Ready') }),
      ],
    ],
  ],
  [
    'editor',
    '层级与属性',
    [
      ['sceneTree', '场景树', '通过标准树的行操作插槽控制节点显隐。选择节点可同步预览。'],
      ['fileTree', '文件树', '文件和文件夹使用标准树的图标插槽。过滤时保留祖先路径。'],
      [
        'inspector',
        '检查器',
        '从字段描述生成属性面板，预览和提交分别回调。',
        () =>
          editor.inspector({
            groups: [
              {
                label: '变换',
                fields: [
                  { key: 'position', kind: 'vector', label: '位置', step: 1 },
                  { key: 'rotation', kind: 'slider', label: '旋转', min: -180, max: 180, unit: '°' },
                  { key: 'visible', kind: 'toggle', label: '可见' },
                ],
              },
            ],
            value: { position: [12, 24], rotation: 20, visible: true },
            onCommit: console.log,
          }),
      ],
      [
        'propertyField',
        '属性行',
        '选择标准控件，传入 render 可替换字段实现。',
        () => editor.propertyField({ label: '缩放', kind: 'vector', value: [1, 1], linked: true }),
      ],
      [
        'anchorPicker',
        '布局锚点',
        '选取九宫格锚点，返回索引和归一化坐标。',
        () => editor.anchorPicker({ value: 4, onChange: console.log }),
      ],
      [
        'gradientInput',
        '渐变编辑',
        '点击色带插入色标，拖动调整位置，点击色块修改颜色。',
        () => editor.gradientInput({ onCommit: console.log }),
      ],
      [
        'curveInput',
        '缓动曲线',
        '拖动控制点，或使用预设调整三次贝塞尔曲线。',
        () => editor.curveInput({ value: [0.32, 0.06, 0.58, 0.94], onCommit: console.log }),
      ],
      [
        'consolePanel',
        '输出台',
        '按级别过滤消息，限制保留行数。',
        () => {
          const log = editor.consolePanel({ limit: 200, clearLabel: '清空' })
          log.log('场景加载完成')
          log.log('未绑定摄像机', 'warn')
          return ui.stack([
            log,
            ui.button({ label: '写入一条消息', size: 'compact', onClick: () => log.log('已更新变换') }),
          ])
        },
      ],
    ],
  ],
  [
    'editor',
    '动画',
    [
      [
        'timeline',
        '时间轴',
        '以秒为单位定位，拖动菱形编辑关键帧。',
        () =>
          editor.timeline({
            duration: 3,
            tracks: [
              { label: '位置 X', keys: [0, 0.6, 1.5, 2.7] },
              { label: '位置 Y', keys: [0.3, 1.2, 2.1, 3] },
              { label: '旋转', keys: [0, 1, 2] },
            ],
            value: 0.75,
            onKeyChange: console.log,
          }),
      ],
      [
        'stateGraph',
        '状态图',
        '点击选择，拖动节点改变布局。连接线跟随节点更新。',
        () =>
          editor.stateGraph({
            nodes: [
              { id: 'idle', label: '待机', x: 0.18, y: 0.55 },
              { id: 'run', label: '奔跑', x: 0.5, y: 0.24 },
              { id: 'jump', label: '跳跃', x: 0.81, y: 0.68 },
            ],
            edges: [
              ['idle', 'run'],
              ['run', 'jump'],
              ['idle', 'jump'],
            ],
            onMove: console.log,
          }),
      ],
    ],
  ],
]
import * as ui from '../src/standard/index.js'
import * as game from '../src/game/index.js'
import * as editor from '../src/editor/index.js'
const $ = (selector) => document.querySelector(selector)
const titles = { standard: '标准', game: '游戏', editor: '编辑器' }
const catalog = sections.flatMap(([area, group, items]) =>
  items.map(([id, label, intro, build]) => ({ area, group, id, label, intro, build })),
)
let current
const trees = ['tree', 'sceneTree', 'fileTree']
const names = ['树视图', '场景树', '文件树']
const assets = {
  Crystal: 'gem',
  Moon: 'moon',
  Planet: 'planet',
  Starbolt: 'bolt',
  Map: 'i-map',
  Pack: 'i-pack',
  Trophy: 'i-trophy',
}
function art(name) {
  const node = ui.icon(assets[name])
  node.setAttribute('viewBox', '0 0 64 64')
  node.setAttribute('class', 'miniArt')
  return node
}
function exampleTree({ id }) {
  const files = id === 'fileTree'
  const items = [
    {
      id: 'root',
      label: files ? 'res://' : 'World',
      selectable: false,
      children: [
        {
          id: 'objects',
          label: files ? 'textures' : 'Objects',
          selectable: false,
          children: ['Crystal', 'Moon', 'Planet'].map((id) => ({ id, label: files ? id + '.svg' : id })),
        },
        {
          id: 'effects',
          label: files ? 'effects' : 'Effects',
          selectable: false,
          children: [{ id: 'Starbolt', label: files ? 'Starbolt.svg' : 'Starbolt' }],
        },
        {
          id: 'interface',
          label: files ? 'icons' : 'Interface',
          selectable: false,
          children: ['Map', 'Pack', 'Trophy'].map((id) => ({ id, label: files ? id + '.svg' : id })),
        },
      ],
    },
  ]
  const board = $('#artboard').content.firstElementChild.cloneNode(true)
  const sprite = board.querySelector('.subject'),
    hidden = new Set()
  function select(key) {
    sprite.querySelector('use').setAttribute('href', '#' + assets[key])
    sprite.style.opacity = hidden.has(key) ? '0' : '1'
    board.querySelector('.assetLabel span').textContent = key + (files ? '.svg' : '')
    board.querySelector('.assetLabel small').textContent = hidden.has(key)
      ? '已隐藏'
      : files
        ? 'SVG'
        : 'Sprite2D'
    if (sprite.isConnected && !matchMedia('(prefers-reduced-motion:reduce)').matches)
      sprite.animate(
        [
          { scale: '.86', opacity: 0 },
          { scale: '1', opacity: hidden.has(key) ? 0 : 1 },
        ],
        { duration: 280, easing: 'cubic-bezier(.22,.84,.28,1)' },
      )
  }
  const opt = {
    label: names[trees.indexOf(id)],
    items,
    value: 'Crystal',
    expanded: ['root', 'objects', 'effects'],
    empty: '没有匹配项',
  }
  const view = (id === 'tree' ? ui.tree : editor[id])({
    ...opt,
    size: 'regular',
    renderIcon: (item) =>
      assets[item.id] ? art(item.id) : ui.icon(item.id === 'root' ? 'layers' : 'folder'),
    onChange: select,
    onVisibilityChange(key, shown) {
      if (shown) hidden.delete(key)
      else hidden.add(key)
      view.setValue(key)
      select(key)
    },
  })
  select('Crystal')
  const search = ui.input({
    type: 'search',
    size: 'compact',
    label: '过滤节点',
    placeholder: '过滤节点…',
    onChange: (q) => view.setFilter(q),
  })
  const pane = ui.stack([search, view], { gap: 10 })
  pane.classList.add('treePane')
  $('#preview').append(pane, board)
  const fn = id === 'tree' ? 'ui.tree' : 'editor.' + id
  const source = JSON.stringify(
    {
      ...opt,
      items: [
        {
          id: 'root',
          label: items[0].label,
          selectable: false,
          children: items[0].children[0].children,
        },
      ],
      expanded: ['root'],
    },
    null,
    2,
  )
  return (
    'const view = ' +
    fn +
    '(' +
    source.slice(0, -2) +
    ',\n  onChange: (id, item) => console.log(id, item)' +
    (id === 'sceneTree' ? ',\n  onVisibilityChange: (id, visible) => console.log(id, visible)' : '') +
    '\n})\nconst search = ui.input({ label: "搜索", onChange: q => view.setFilter(q) })\ndocument.body.append(ui.stack([search, view]))'
  )
}
function codeFor(build) {
  const body = build.toString().split(/=>/).slice(1).join('=>').trim()
  if (!body.startsWith('{')) return 'const view = ' + body + '\ndocument.body.append(view)'
  return body
    .slice(1, -1)
    .replace(/\n  /g, '\n')
    .trim()
    .replace(/return ([^]*?)$/, 'document.body.append($1)')
}
function highlight(text) {
  const code = $('#source')
  code.replaceChildren()
  const tokens = text.split(
    /((?:'[^'\n]*'|"[^"\n]*")|\b(?:const|import|from|true|false|new|return)\b|\b\d+(?:\.\d+)?\b|\b\w+(?=\())/g,
  )
  tokens.forEach((s, i) => {
    if (i % 2 === 0) {
      code.append(s)
      return
    }
    const token = document.createElement('span')
    token.className = /^['"]/.test(s)
      ? 'string'
      : /^\d/.test(s)
        ? 'numeric'
        : /^(const|import|from|true|false|new|return)$/.test(s)
          ? 'keyword'
          : 'fn'
    token.textContent = s
    code.append(token)
  })
}
function render() {
  const { area, group, id, label, intro, build } = current
  document.title = label + ' · Mors UI JS'
  $('#area').textContent = titles[area] + '组件'
  $('#section').textContent = group
  $('#title').textContent = label
  $('#name').textContent = id
  $('#intro').textContent = intro
  $('#types').href = './src/' + area + '/index.d.ts'
  const preview = $('#preview')
  preview.replaceChildren()
  preview.className = build ? 'single' : 'trees'
  const modes = $('#modes')
  modes.replaceChildren()
  let source
  if (build) {
    const node = build()
    preview.append(node)
    source = codeFor(build)
  } else {
    modes.append(
      ui.segment({
        label: '树的用法',
        size: 'compact',
        value: id,
        options: trees.map((value, i) => ({ value, label: names[i] })),
        onChange: (key) => (location.hash = key),
      }),
    )
    source = exampleTree(current)
  }
  const imports = ['ui', 'game', 'editor']
    .filter((n) => source.includes(n + '.'))
    .map((n) => 'import * as ' + n + " from 'mors-ui-js/" + (n === 'ui' ? 'standard' : n) + "'")
    .join('\n')
  highlight(imports + "\nimport 'mors-ui-js/style.css'\n\n" + source)
  $('#copy').textContent = '复制代码'
}
function menu() {
  const list = $('#catalog'),
    query = $('#find').value.trim().toLowerCase()
  list.replaceChildren()
  for (const [area, name, items] of sections) {
    if (!query && area !== current.area) continue
    const entries = items.filter(
      ([id, label]) => !query || (id + ' ' + label + ' ' + name).toLowerCase().includes(query),
    )
    if (!entries.length) continue
    const section = document.createElement('h3')
    section.textContent = (query ? titles[area] + ' / ' : '') + name
    list.append(section)
    for (const [id, label] of entries) {
      const link = document.createElement('a'),
        tag = document.createElement('code')
      link.href = '#' + id
      tag.textContent = id
      link.append(label, tag)
      if (current.id === id) link.setAttribute('aria-current', 'page')
      link.onclick = () => {
        document.body.classList.remove('open')
        $('#find').value = ''
        if (current.id === id) menu()
      }
      list.append(link)
    }
  }
  if (!list.childElementCount) list.textContent = '没有匹配的组件'
}
function route() {
  current = catalog.find((item) => item.id === location.hash.slice(1)) || catalog[0]
  document
    .querySelectorAll('[data-area]')
    .forEach((link) =>
      link.setAttribute('aria-current', link.dataset.area === current.area ? 'page' : 'false'),
    )
  document.body.classList.remove('open')
  $('#find').value = ''
  menu()
  render()
  $('#catalog [aria-current]')?.scrollIntoView({ block: 'nearest' })
  window.scrollTo(0, 0)
}
$('#drawer').onclick = () => document.body.classList.toggle('open')
$('#loupe').append(ui.icon('search'))
$('#find').oninput = menu
$('#reset').append(ui.icon('reload'))
$('#reset').onclick = render
$('#copy').onclick = async () => {
  const source = $('#source')
  try {
    await navigator.clipboard.writeText(source.textContent)
    $('#copy').textContent = '已复制'
  } catch {
    const range = document.createRange()
    range.selectNodeContents(source)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    $('#copy').textContent = '已选中'
  }
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') document.body.classList.remove('open')
  if (e.key === '/' && !e.target.closest('input,textarea,select')) {
    e.preventDefault()
    document.body.classList.add('open')
    $('#find').focus()
  }
  if (e.key === 'Enter' && e.target === $('#find')) $('#catalog a')?.click()
})
window.addEventListener('hashchange', route)
route()

document.querySelector('.shell').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) document.body.classList.remove('open')
})
