import { sections, titles, catalog } from './catalog.js'
import * as ui from '../src/standard/index.js'
import * as editor from '../src/editor/index.js'
const $ = (selector) => document.querySelector(selector)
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
  pane.destroy = () => view.destroy()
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
  return 'const view = (' + build.toString() + ')()\ndocument.body.append(view)'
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
  $('#types').href =
    './src/' + area + (group === '节点编辑' || id === 'stateGraph' ? '/graph.d.ts' : '/index.d.ts')
  const preview = $('#preview')
  preview.firstElementChild?.destroy?.()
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
// The catalog and its detail keep their nodes as the available space changes.
const narrow = matchMedia('(max-width: 760px)')
const drawer = $('#drawer')
const library = $('#library')
function dismissCatalog() {
  showCatalog(false)
  drawer.focus({ preventScroll: true })
}
$('.catalogTools').append(
  ui.button({
    label: '关闭目录',
    icon: 'close',
    iconOnly: true,
    tone: 'quiet',
    onClick: dismissCatalog,
  }),
)
function showCatalog(open, search = false) {
  const expanded = narrow.matches && open
  document.body.classList.toggle('open', expanded)
  drawer.setAttribute('aria-expanded', String(expanded))
  $('main').inert = expanded
  if (search) $('#find').focus()
  else if (expanded) ($('#catalog [aria-current]') ?? $('#find')).focus()
}
narrow.addEventListener('change', () => {
  const active = library.contains(document.activeElement)
  showCatalog(false)
  if (narrow.matches && active) drawer.focus({ preventScroll: true })
})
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
      link.onclick = (event) => {
        showCatalog(false)
        if (narrow.matches) $('h1').focus({ preventScroll: true })
        if (current.id === id) {
          event.preventDefault()
          if (!narrow.matches) link.focus()
        }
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
  showCatalog(false)
  $('#find').value = ''
  menu()
  render()
  $('#catalog [aria-current]')?.scrollIntoView({ block: 'nearest' })
  window.scrollTo(0, 0)
}
drawer.onclick = () => showCatalog(true)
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
  if (e.defaultPrevented || e.isComposing) return
  if (e.key === 'Escape' && document.body.classList.contains('open')) {
    e.preventDefault()
    dismissCatalog()
  }
  if (e.key === '/' && !e.target.closest('input,textarea,select,[contenteditable],dialog,.morsFloat')) {
    e.preventDefault()
    showCatalog(true, true)
  }
  if (e.key === 'Enter' && e.target === $('#find')) $('#catalog a')?.click()
})
window.addEventListener('hashchange', route)
route()

document.querySelector('.shell').addEventListener('click', (e) => {
  if (e.target === e.currentTarget && document.body.classList.contains('open')) {
    dismissCatalog()
  }
})
