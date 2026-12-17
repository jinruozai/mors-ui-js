import { catalog, titles } from '../docs/catalog.js'
import { sceneTree, fileTree } from '../src/editor/index.js'
import { mountAdventure } from './adventure.js'

const $ = (s) => document.querySelector(s)
const links = (name) => Array.from(document.querySelectorAll(name + ' a'))

function hierarchy(files) {
  const build = files ? fileTree : sceneTree
  return build({
    label: files ? '文件树' : '场景树',
    items: [
      {
        id: 'root',
        label: files ? 'res://' : 'World',
        selectable: false,
        children: [
          {
            id: 'objects',
            label: files ? 'textures' : 'Objects',
            selectable: false,
            children: ['Crystal', 'Moon', 'Planet'].map((id) => ({
              id,
              label: files ? id + '.svg' : id,
            })),
          },
          {
            id: 'effects',
            label: files ? 'effects' : 'Effects',
            selectable: false,
            children: [{ id: 'spark', label: files ? 'Spark.svg' : 'Spark' }],
          },
        ],
      },
    ],
    expanded: ['root', 'objects'],
    value: 'Crystal',
    visibilityLabel: (item, visible) => (visible ? '隐藏 ' : '显示 ') + item,
  })
}

// Keep custom animated demos, and fill every other slot from the documentation.
function makeCards() {
  const searchTerms = {
    sceneTree: '场景层级',
    fileTree: '文件系统 文件管理器 FileSystem',
    consolePanel: '日志 控制台 Log Output',
    inspector: '属性面板',
    timeline: '动画编辑器 AnimationPlayer',
    stateGraph: '状态机 动画树 AnimationTree',
    meter: '血条 能量条 生命值',
    numberInput: '数值拖动',
    vectorInput: '坐标 位置',
  }
  const grid = $('main.grid')
  for (const item of catalog) {
    if ($('[data-component="' + item.id + '"]')) continue
    const card = document.createElement('section')
    card.className = 'cell librarySample'
    card.dataset.component = item.id
    card.innerHTML =
      '<div class="caption"><span></span><h2></h2><small></small></div><div class="stage"></div>'
    const mount = () => {
      card.querySelector('.stage').append(item.build ? item.build() : hierarchy(item.id === 'fileTree'))
    }
    if (
      item.group === '节点编辑' ||
      item.id === 'stateGraph' ||
      [
        'dataGrid',
        'list',
        'fileBrowser',
        'collectionBrowser',
        'codeInput',
        'propertyForm',
        'dockLayout',
        'clipList',
        'dictInput',
        'arrayInput',
        'arrayEditor',
        'structInput',
      ].includes(item.id)
    ) {
      card.mount = mount
    } else mount()
    grid.insertBefore(card, $('#extras'))
  }
  // Put the two tree adapters next to the inspector, as in the editor.
  const editorOrder = [
    'sceneTree',
    'fileTree',
    'inspector',
    'consolePanel',
    'timelineTrack',
    'timeline',
    'stateGraph',
    ...catalog.filter((c) => c.group === '节点编辑').map((c) => c.id),
    'anchorPicker',
    'gradientInput',
    'curveInput',
    'propertyField',
    ...catalog.filter((c) => c.group === '资源与数据').map((c) => c.id),
  ]
  $('#extras').before(...editorOrder.map((id) => $('[data-component="' + id + '"]')))
  const samples = Array.from(grid.querySelectorAll('[data-variant]'))
  $('#extras').after(...samples)
  const editorSamples = samples.find((card) => card.dataset.variant === 'editor')
  editorSamples.before($('#partContext'))

  return Array.from(grid.querySelectorAll('.cell'), (card) => {
    const item = catalog.find((c) => c.id === card.dataset.component)
    const area = item?.area ?? card.dataset.variant
    const caption = card.querySelector('.caption')
    const label = caption.querySelector('h2')
    const tag = caption.querySelector('span')
    const source = caption.querySelector('small')
    const aliases = [label.textContent, source.textContent, card.dataset.search, card.dataset.set]
    card.dataset.area = area
    tag.textContent = titles[area]
    if (item) {
      const link = document.createElement('a')
      link.href = '../#' + item.id
      link.textContent = item.id
      link.title = '查看' + item.label + '用法'
      source.replaceChildren(link)
      label.textContent = item.label
    }
    const fields = [
      ...aliases,
      titles[area],
      area,
      item?.group,
      item?.id,
      item?.label,
      searchTerms[item?.id],
    ].join(' ')
    // Match both API names and whole words, e.g. "tree" in sceneTree and "log" without Dialog.
    const keywords = (' ' + fields + ' ' + fields.replace(/([a-z])([A-Z])/g, '$1 $2')).toLowerCase()
    return { card, area, keywords, core: !!item }
  })
}

function embeddedPreview() {
  const container = $('#embedded')
  const frames = new Map()
  return function display(id, label) {
    const file = { workspace: 'composition', settings: 'settings' }[id]
    container.hidden = !file
    for (const [key, frame] of frames) frame.hidden = key !== id
    if (!file || frames.has(id)) return
    const frame = document.createElement('iframe')
    frame.src = './' + file + '.html'
    frame.title = label
    frame.className = file
    if (id === 'workspace') {
      frame.addEventListener('load', () => {
        const doc = frame.contentDocument
        doc.body.classList.add('embedded')
        new ResizeObserver(([entry]) => {
          if (entry.contentRect.height) frame.style.height = Math.ceil(entry.contentRect.height) + 'px'
        }).observe(doc.body)
      })
    }
    container.append(frame)
    frames.set(id, frame)
  }
}

export function initGallery({ observe, showAnimation, refreshKey }) {
  const cards = makeCards()
  const lazy = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        if (isIntersecting) {
          lazy.unobserve(target)
          target.mount()
          delete target.mount
        }
    },
    { rootMargin: '420px 0px' },
  )
  cards.forEach(({ card }) => {
    observe(card)
    if (card.mount) lazy.observe(card)
  })
  const search = $('#findKit')
  const areas = links('.areas'),
    scenes = links('.scenes'),
    views = links('.views')
  const display = embeddedPreview()
  const adventure = $('#adventure')
  const sheet = $('#sheet')
  let loadingSheet
  let currentArea = areas[0],
    currentScene = scenes[0],
    combined = false

  function filter() {
    const query = search.value.trim().toLowerCase()
    const term = /^[a-z]/.test(query) ? ' ' + query : query
    const category = currentArea.dataset.area
    const totals = { all: 0, standard: 0, game: 0, editor: 0 }
    let extras = 0
    for (const { card, area, keywords, core } of cards) {
      const match = keywords.includes(term)
      if (core && match) {
        totals[area]++
        totals.all++
      }
      card.hidden = combined || !match || (category !== 'all' && category !== area)
      if (!card.hidden && !core) extras++
    }
    for (const link of areas) link.querySelector('small').textContent = totals[link.dataset.area]
    $('#extras').hidden = !extras
    $('#extras small').textContent = extras
    $('#noKit').hidden = combined || totals[category] + extras > 0
    $('#partContext').hidden = combined || category !== 'editor' || !!term
    $('#total').textContent = combined
      ? currentScene.textContent
      : totals[category] + ' 个组件，' + extras + ' 个扩展示例'
    $('#pageInfo').textContent = combined
      ? 'PREVIEW / ' + String(scenes.indexOf(currentScene) + 1).padStart(2, '0')
      : totals[category] + ' COMPONENTS'
    if (!$('#keyPreview').closest('.cell').hidden) refreshKey()
  }
  function route() {
    const scene = scenes.find((link) => link.hash === location.hash)
    combined = !!scene
    if (combined) currentScene = scene
    else currentArea = areas.find((link) => link.hash === location.hash) ?? areas[0]
    const id = combined ? scene.hash.slice(1) : 'components'
    const animation = id === 'animation' || id === 'states'
    views[0].setAttribute('href', currentArea.hash)
    views[1].setAttribute('href', currentScene.hash)
    for (const link of [...views, ...areas, ...scenes]) {
      if (link.hash === (scene ?? currentArea).hash) link.setAttribute('aria-current', 'page')
      else link.removeAttribute('aria-current')
    }
    document.title = (combined ? scene.textContent : '基础 UI 组件') + ' · Mors UI JS'
    document.body.classList.toggle('inMotion', animation)
    for (const key of ['.areas', '.kitFind', '#auto', '#openLab', 'footer .hud'])
      $(key).hidden = combined
    $('.scenes').hidden = !combined
    $('#editor').hidden = id !== 'editor'
    $('#motion').hidden = !animation
    if (animation) showAnimation(id === 'states')
    sheet.hidden = id !== 'sheet'
    if (!sheet.hidden) loadingSheet ??= import('./sheet.js').then(({ mountSheet }) => mountSheet(sheet))
    adventure.hidden = id !== 'expedition'
    if (!adventure.hidden && !adventure.childElementCount) mountAdventure(adventure)
    display(id, scene?.textContent)
    filter()
  }
  function navigate(id) {
    const insideMotion = !$('#motion').hidden && (id === 'animation' || id === 'states')
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id)
    route()
    if (!insideMotion) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  for (const link of [...areas, ...scenes, ...views]) {
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      navigate(link.hash.slice(1))
    })
  }
  window.addEventListener('hashchange', route)
  search.addEventListener('input', filter)
  $('#clearSearch').onclick = () => {
    search.value = ''
    filter()
    search.focus()
  }
  document.addEventListener('keydown', (e) => {
    if (
      !combined &&
      e.key === '/' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.target.closest('input,textarea,select,[contenteditable]') &&
      !$('dialog[open]')
    ) {
      e.preventDefault()
      search.focus()
      search.select()
    }
  })
  route()
  return navigate
}
