import { mountRunBar } from './run-bar.js'
import * as ui from '../src/standard/index.js'
import { workbench, viewport } from '../src/editor/index.js'

const $ = (selector) => document.querySelector(selector)
const tool = (label, icon, onClick) =>
  ui.button({ label, icon, onClick, size: 'compact', iconOnly: true, tone: 'quiet' })
const routes = ['editor', 'workspace', 'animation', 'states', 'history', 'performance', 'sheet']
const segment = (label, options, onChange) =>
  ui.segment({
    label,
    options: options.map(([value, label, icon]) => ({ value, label, icon })),
    onChange,
    size: 'compact',
    gap: 2,
  })

function setupProfiler() {
  const chart = ui.seriesChart({ series: [], label: '帧间隔', min: 0, limit: 80 })
  chart.setAttribute('preserveAspectRatio', 'none')
  const stats = ui.text({ text: '采样中…' })
  $('#performancePane').append(
    ui.stack([ui.text({ text: '视图帧间隔', size: 'compact' }), stats], { gap: 10 }),
    chart,
  )
  let token = 0,
    last = 0,
    start = 0,
    count = 0
  const samples = []
  function frame(t) {
    if (last) {
      samples.push(t - last)
      if (samples.length > 80) samples.shift()
      count++
      if (t - start >= 350) {
        const ms = (t - start) / count
        stats.textContent = Math.round(1000 / ms) + ' FPS · ' + ms.toFixed(1) + ' ms'
        chart.setValue([{ label: 'ms', values: samples, color: '#91d5cf' }])
        start = t
        count = 0
      }
    } else start = t
    last = t
    token = requestAnimationFrame(frame)
  }
  function refresh() {
    const active =
      !document.hidden &&
      !$('#editor').hidden &&
      !$('#performancePane').hidden &&
      !$('#bottomArea').hidden
    if (active && !token) token = requestAnimationFrame(frame)
    else if (!active) {
      cancelAnimationFrame(token)
      token = last = count = 0
    }
  }
  document.addEventListener('visibilitychange', refresh)
  return refresh
}
function setupHistory({ historyBack, historyForward, go }) {
  const pane = $('#historyPane')
  function refresh() {
    if (pane.hidden || $('#editor').hidden) return
    const entries = [null, ...historyBack, ...historyForward.slice().reverse()]
    const items = entries.map((entry, index) => {
      const label = entry
        ? entry.resource.name +
          '  ·  ' +
          Object.keys(entry.after)
            .filter((key) => entry.before[key] !== entry.after[key])
            .map((key) => key + ' ' + entry.after[key])
            .join('   ')
        : '初始状态'
      const row = ui.button({
        label,
        icon: index === historyBack.length ? 'check' : 'history',
        size: 'compact',
        tone: 'quiet',
        onClick: () => go(index),
      })
      row.setAttribute('aria-current', String(index === historyBack.length))
      return row
    })
    pane.replaceChildren(...items)
    pane.scrollTop = items[historyBack.length].offsetTop - pane.clientHeight / 2
  }
  pane.addEventListener('historychange', refresh)
  return refresh
}
export function createWorkspace({ navigate, showAnimation, sceneHistory, onZoom }) {
  const host = $('#editor'),
    side = $('.explorer'),
    main = $('#mainArea'),
    bottom = $('#bottomArea'),
    right = $('#rightArea')
  side.append(
    ui.split($('.explorerTop'), $('.explorer .files'), {
      vertical: true,
      value: 56,
      min: 30,
      max: 74,
      label: '层级与文件',
    }),
  )
  let page, loadingSheet, focusLayout
  const heights = { output: 208, motion: 372 }
  const refreshProfile = setupProfiler(),
    refreshHistory = setupHistory(sceneHistory)
  const layout = workbench({
    main,
    left: side,
    right,
    bottom,
    sizes: { left: 248, right: 308, bottom: 208 },
    minimum: { left: 196, right: 264, mainWidth: 360, mainHeight: 180, bottom: 144 },
    labels: { left: '左侧栏宽度', right: '检查器宽度', bottom: '底部面板高度' },
    onLayoutChange: updatePanels,
  })
  $('#editorBody').append(layout)
  const controls = new Map()
  const focus = tool('专注主视图', 'focus', () => {
    if (focusLayout) {
      layout.setLayout(focusLayout)
      focusLayout = null
    } else {
      focusLayout = layout.getLayout()
      layout.setLayout({ collapsed: ['left', 'bottom', 'right'] })
    }
    updatePanels()
  })
  $('#focusView').append(focus)
  for (const [key, label] of [
    ['left', '左侧栏'],
    ['bottom', '底部面板'],
    ['right', '右侧栏'],
  ]) {
    const btn = tool(label, key + 'Panel', () => {
      focusLayout = null
      layout.toggle(key)
    })
    controls.set(key, btn)
  }
  $('#panelButtons').append(ui.toolbar([...controls.values()], { label: '面板布局', gap: 1 }))
  function updatePanels() {
    for (const [key, btn] of controls) btn.setAttribute('aria-pressed', String(!layout.isCollapsed(key)))
    focus.setAttribute('aria-pressed', String(!!focusLayout))
    refreshProfile()
  }
  const brand = document.createDocumentFragment()
  const mark = ui.icon('mors')
  mark.classList.add('brandMark')
  mark.setAttribute('viewBox', '0 0 48 48')
  brand.append(mark, ui.text({ text: 'MORS' }))
  const project = ui.menuButton({
    label: 'MORS',
    content: brand,
    size: 'compact',
    tone: 'quiet',
    items: () =>
      [
        {
          label: '重置面板布局',
          icon: 'reload',
          action() {
            focusLayout = null
            heights.output = 208
            heights.motion = 372
            layout.reset()
            if (!$('#motion').hidden) layout.setLayout({ sizes: { bottom: heights.motion } })
            $('.explorer .morsSplit').setValue(56)
          },
        },
        { label: '导出动画 JSON', icon: 'mSave', action: () => $('#mExport').click() },
        { label: '游戏界面', icon: 'star', action: () => navigate('expedition') },
        { label: '声音设置', icon: 'adjust', action: () => navigate('settings') },
        { label: '返回组件库', icon: 'grid', action: () => $('.views a').click() },
      ].map((item) => ({ ...item, label: bar.translate(item.label) })),
    onSelect: (item) => item.action(),
  })
  $('#projectMenu').append(project)
  const docs = segment(
    '主视图',
    [
      ['editor', '场景', 'cube'],
      ['sheet', '道具表', 'grid'],
    ],
    navigate,
  )
  $('#documentTabs').append(docs)
  function explore(id) {
    $('.scene').hidden = id === 'clips'
    $('.clipsPane').hidden = id !== 'clips'
    sources.setValue(id)
  }
  const sources = segment(
    '资源类型',
    [
      ['scene', '层级', 'hierarchy'],
      ['clips', '片段', 'layers'],
    ],
    (id) => {
      if (id === 'clips' && $('#motion').hidden) navigate('animation')
      else explore(id)
    },
  )
  $('#explorerTabs').append(sources)
  function inspect(id) {
    $('.inspector').hidden = id !== 'node'
    $('.animInspector').hidden = id !== 'motion'
    $('#sheetInspector').hidden = id !== 'item'
    tabs.setValue(id)
  }
  const tabs = segment(
    '右侧工具',
    [
      ['node', '检查器', 'adjust'],
      ['motion', '动画属性', 'mFilm'],
      ['item', '道具属性', 'grid'],
    ],
    inspect,
  )
  $('#inspectorTabs').append(tabs)
  const tools = segment(
    '底部工具',
    [
      ['editor', '输出', 'terminal'],
      ['animation', '动画', 'mFilm'],
      ['states', '状态机', 'mNodes'],
      ['performance', '性能', 'activity'],
      ['history', '历史', 'history'],
    ],
    (id) => navigate(id),
  )
  tools.children[1].id = 'toTime'
  tools.children[2].id = 'toTree'
  $('#bottomBar').append(tools)
  const stop = tool('停止并回到起点', 'stop', () => {
    if (!bar.stop()) $('#motion').dispatchEvent(new Event('stop'))
  })
  stop.id = 'stopMotion'
  $('#mPlay').after(stop)
  viewport({
    host: $('#world'),
    content: $('#sceneCamera'),
    controls: $('#cameraTools'),
    onChange: (view) => onZoom(view.zoom),
  })
  const bar = mountRunBar({ navigate })
  host.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.target.closest('input,textarea,select,[contenteditable],dialog')) return
    if (
      (e.metaKey || e.ctrlKey) &&
      e.key.toLowerCase() === 'z' &&
      !document.body.classList.contains('inMotion') &&
      page !== 'sheet'
    ) {
      e.preventDefault()
      $(e.shiftKey ? '#redo' : '#undo').click()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (
      host.hidden ||
      e.defaultPrevented ||
      $('dialog[open]') ||
      e.target.closest('input,textarea,select,[contenteditable]')
    )
      return
    if (e.key === 'Escape' && focusLayout) focus.click()
  })
  return {
    routes,
    show(id) {
      if (id === 'workspace') id = 'editor'
      if (id !== page) bar.stop()
      const motion = id === 'animation' || id === 'states'
      const sheet = id === 'sheet'
      document.body.classList.toggle('inMotion', motion)
      $('#motion').hidden = !motion
      page = id
      if (!id) {
        showAnimation(null)
        refreshProfile()
        return
      }
      layout.measure()
      const sizes = layout.getLayout().sizes
      if (motion && layout.isCollapsed('bottom')) {
        focusLayout = null
        layout.setCollapsed('bottom', false)
      }
      if (motion !== !$('#motionScene').hidden) {
        heights[motion ? 'output' : 'motion'] = sizes.bottom
        layout.setLayout({ sizes: { bottom: heights[motion ? 'motion' : 'output'] } })
      }
      $('#sceneHistory').hidden = motion || sheet
      $('.historyTools').hidden = !motion
      $('#motionScene').hidden = $('#animationHud').hidden = !motion
      $('.viewport').hidden = $('#viewTools').hidden = sheet
      $('#sheet').hidden = !sheet
      $('#coords').hidden = motion
      $('.console').hidden = !sheet && id !== 'editor'
      $('#historyPane').hidden = id !== 'history'
      $('#performancePane').hidden = id !== 'performance'
      tabs.children[1].hidden = !motion
      tabs.children[2].hidden = !sheet
      tabs.children[1].lastChild.textContent = bar.translate(id === 'states' ? '状态转换' : '动画属性')
      inspect(sheet ? 'item' : motion ? 'motion' : 'node')
      explore(motion ? 'clips' : 'scene')
      tools.setValue(sheet ? 'editor' : id)
      docs.setValue(sheet ? 'sheet' : 'editor')
      if (sheet)
        loadingSheet ??= import('./sheet.js').then(({ mountSheet }) =>
          mountSheet($('#sheet'), $('#sheetInspector')),
        )
      showAnimation(motion ? id === 'states' : null)
      refreshHistory()
      updatePanels()
    },
  }
}
