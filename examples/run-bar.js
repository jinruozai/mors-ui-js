import { button, icon, select, toolbar, toast } from '../src/standard/index.js'

const $ = (s) => document.querySelector(s)
const labels = {
  运行控制: 'Run controls',
  运行项目: 'Run Project',
  重新运行: 'Restart',
  运行当前场景: 'Run Current Scene',
  暂停: 'Pause',
  继续: 'Resume',
  停止: 'Stop',
  编辑器操作: 'Editor Input',
  游戏输入: 'Game Input',
  编辑器相机: 'Editor Camera',
  游戏相机: 'Game Camera',
  编辑器内运行: 'Run in Editor',
  独立窗口运行: 'Run in Separate Window',
  重置面板布局: 'Reset Layout',
  '导出动画 JSON': 'Export Animation JSON',
  游戏界面: 'Game UI',
  声音设置: 'Audio Settings',
  返回组件库: 'Component Library',
  层级: 'Hierarchy',
  片段: 'Clips',
  场景: 'Scene',
  道具表: 'Items',
  检查器: 'Inspector',
  动画属性: 'Clip Properties',
  状态转换: 'Transition',
  道具属性: 'Item Properties',
  输出: 'Output',
  动画: 'Animation',
  状态机: 'State Machine',
  性能: 'Profiler',
  历史: 'History',
  文件系统: 'Files',
  动画片段: 'Animation Clips',
  时间轴: 'Timeline',
  左侧栏: 'Left Sidebar',
  底部面板: 'Bottom Panel',
  右侧栏: 'Right Sidebar',
  筛选节点: 'Filter nodes',
  筛选属性: 'Filter properties',
  筛选文件: 'Filter files',
  筛选消息: 'Filter messages',
  请允许打开预览窗口: 'Allow pop-ups for the preview',
  语言: 'Language',
}
const glyphs = {
  scene: 'M3 10h18v10H3zM3 8l-.6-3.3L20 2l.6 3.3zM7 4l2.6 3m3-4 2.6 3M10 13l5 2.5-5 2.5z',
  pointer: 'M3 3l6 17 2.4-7.1 6.4 6.4 1.5-1.5-6.4-6.4L20 9z',
  game: 'M8 6h8q3 0 4 4l1.5 6q.5 4-3 2l-3-3h-7l-3 3q-3.5 2-3-2L4 10q1-4 4-4ZM6 11h4M8 9v4m7-1h.2m2-2h.2',
  camera:
    'M3 11h12v9H3zM15 14l6-3v9l-6-3M9 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM17 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  frame: 'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M9 8l6 4-6 4z',
  embedded: 'M3 4h18v16H3zM10 9l5 3-5 3z',
  external: 'M12 5H4v15h15v-8M10 14 20 4m-6 0h6v6',
}
function symbol(name) {
  if (!glyphs[name]) return icon(name)
  const svg = icon('play')
  svg.firstChild.setAttribute('d', glyphs[name])
  return svg
}

// The separate preview shares the same animation clock. Copy the static artwork once.
function openPreview(onClose, onKey) {
  const popup = window.open('', '_blank', 'popup,width=890,height=540')
  if (!popup) return
  const doc = popup.document
  doc.title = 'MORS / 星屿计划'
  for (const link of document.querySelectorAll('link[rel=stylesheet]')) {
    const css = link.cloneNode()
    css.href = link.href
    doc.head.append(css)
  }
  for (const svg of document.querySelectorAll('body > svg[width="0"], .page > svg[width="0"]'))
    doc.body.append(svg.cloneNode(true))
  const world = doc.createElement('div')
  world.id = 'world'
  world.style.cssText = 'height:100vh;cursor:default'
  const layer = $('#sceneCamera').cloneNode(true)
  layer.querySelector('#sprite').remove()
  layer.querySelector('.graph').remove()
  layer.style.transform = 'none'
  world.append(layer)
  doc.body.append(world)
  const actor = $('#mActor'),
    shadow = $('#castShadow')
  const copy = layer.querySelector('#mActor'),
    shade = layer.querySelector('#castShadow')
  const sourceIcon = actor.querySelector('use'),
    previewIcon = copy.querySelector('use')
  const observer = new MutationObserver(() => {
    copy.style.cssText = actor.style.cssText
    shade.style.cssText = shadow.style.cssText
    const href = sourceIcon.getAttribute('href')
    if (previewIcon.getAttribute('href') !== href) previewIcon.setAttribute('href', href)
  })
  observer.observe(actor, { attributeFilter: ['style'] })
  observer.observe(sourceIcon, { attributeFilter: ['href'] })
  observer.observe(shadow, { attributeFilter: ['style'] })
  popup.addEventListener('pagehide', onClose, { once: true })
  popup.addEventListener('keydown', onKey)
  return {
    focus: () => popup.focus(),
    close() {
      observer.disconnect()
      popup.removeEventListener('pagehide', onClose)
      if (!popup.closed) popup.close()
    },
  }
}

export function mountRunBar({ navigate }) {
  const world = $('#world'),
    motion = $('#motion'),
    actor = $('#mActor')
  let en = false,
    active = false,
    paused = false,
    gameInput = false,
    gameCamera = false,
    separate = false,
    preview
  let offsetX = 0,
    offsetY = 0
  const translate = (key) => (en ? (labels[key] ?? key) : key)
  const control = (id, onClick) => {
    const el = button({ size: 'compact', tone: 'quiet', iconOnly: true, onClick })
    el.id = id
    return el
  }
  const run = control('runProject', () => start('project'))
  const scene = control('runScene', () => start('scene'))
  const pause = control('pauseRun', () => motion.dispatchEvent(new Event('pauseRun')))
  const halt = control('stopRun', stop)
  const input = control('runInput', () => {
    gameInput = !gameInput
    sync()
  })
  const camera = control('runCamera', () => {
    gameCamera = !gameCamera
    sync()
  })
  const target = control('runTarget', () => {
    separate = !separate
    sync()
  })
  const divider = () => {
    const el = document.createElement('span')
    el.className = 'runDivider'
    el.setAttribute('aria-hidden', 'true')
    return el
  }
  const bar = toolbar([run, scene, divider(), pause, halt, divider(), input, camera, target], {
    label: '运行控制',
    gap: 3,
  })
  $('#runBar').append(bar)
  function paint(el, label, glyph, pressed) {
    el.title = translate(label)
    el.setAttribute('aria-label', el.title)
    if (pressed != null) el.setAttribute('aria-pressed', String(pressed))
    if (el.dataset.glyph !== glyph) {
      el.dataset.glyph = glyph
      el.replaceChildren(symbol(glyph))
    }
  }
  function sync() {
    bar.setAttribute('aria-label', translate('运行控制'))
    paint(run, active ? '重新运行' : '运行项目', active ? 'reload' : 'play')
    run.classList.toggle('running', active)
    paint(scene, '运行当前场景', 'scene')
    paint(pause, paused ? '继续' : '暂停', 'pause', paused)
    paint(halt, '停止', 'stop')
    paint(input, gameInput ? '游戏输入' : '编辑器操作', gameInput ? 'game' : 'pointer', gameInput)
    paint(camera, gameCamera ? '游戏相机' : '编辑器相机', gameCamera ? 'frame' : 'camera', gameCamera)
    paint(
      target,
      separate ? '独立窗口运行' : '编辑器内运行',
      separate ? 'external' : 'embedded',
      separate,
    )
    scene.disabled = target.disabled = active
    pause.disabled = halt.disabled = !active
    world.classList.toggle('runningPreview', active)
    world.classList.toggle('gameCamera', gameCamera)
    world.classList.toggle('gameInput', gameInput)
    $('#cameraTools').inert = gameCamera
    $('#showGrid').disabled = gameCamera
  }
  function start(mode) {
    if (!$('#sheet').hidden) navigate('editor')
    $('#motionScene').hidden = false
    if (separate && !preview) {
      preview = openPreview(stop, onKey)
      if (!preview) {
        $('#motionScene').hidden = motion.hidden
        toast(translate('请允许打开预览窗口'))
        return
      }
    }
    offsetX = offsetY = 0
    actor.style.translate = ''
    active = true
    motion.dispatchEvent(new CustomEvent('run', { detail: mode }))
    preview?.focus()
  }
  function stop() {
    if (!active) return false
    active = paused = false
    preview?.close()
    preview = null
    actor.style.translate = ''
    motion.dispatchEvent(new Event('stop'))
    $('#motionScene').hidden = motion.hidden
    sync()
    return true
  }
  function onKey(e) {
    if (!active || !gameInput || paused || e.target.closest?.('input,select,textarea,[contenteditable]'))
      return
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]
    if (!dir) return
    e.preventDefault()
    e.stopPropagation()
    offsetX += dir[0] * 8
    offsetY += dir[1] * 8
    actor.style.translate = offsetX + 'px ' + offsetY + 'px'
  }
  document.addEventListener('keydown', onKey, true)
  window.addEventListener('pagehide', stop)
  motion.addEventListener('playback', (e) => {
    paused = !e.detail
    sync()
  })
  for (const type of ['wheel', 'pointerdown'])
    world.addEventListener(
      type,
      (e) => {
        if ((gameInput || gameCamera) && !e.target.closest('input,button,select,#coords')) {
          e.preventDefault()
          e.stopImmediatePropagation()
        }
      },
      { capture: true, passive: false },
    )

  const language = select({
    label: '语言',
    size: 'compact',
    value: 'zh-CN',
    options: [
      { value: 'en', label: 'English' },
      { value: 'zh-CN', label: '中文' },
    ],
    onChange(locale) {
      en = locale === 'en'
      language.setAttribute('aria-label', translate('语言'))
      const reverse = new Map(Object.entries(labels).map(([k, v]) => [v, k]))
      const localize = (text) => (en ? translate(text) : (reverse.get(text) ?? text))
      for (const node of document.querySelectorAll('#editor .segment button,#editor .dockTitle h2')) {
        const text = node.lastChild
        if (text?.nodeType === Node.TEXT_NODE) text.textContent = localize(text.textContent.trim())
      }
      for (const field of document.querySelectorAll('#editor input[type=search]'))
        field.placeholder = localize(field.placeholder)
      sync()
    },
  })
  $('#editorLanguage').append(language)
  sync()
  return { stop, translate }
}
