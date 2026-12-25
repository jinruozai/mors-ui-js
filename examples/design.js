import { button, select, setTheme, setLocale, tree, editor } from '../src/index.js'
const root = document.documentElement
const narrow = () => matchMedia('(max-width:760px)').matches
const group = (...tabs) => ({ tabs, active: tabs[0] })
function initial() {
  const first = group('view'),
    second = group('curve'),
    notes = group('presets', 'guide')
  return {
    root: narrow()
      ? { axis: 'y', ratio: 37, first, second: { axis: 'y', ratio: 70, first: second, second: notes } }
      : { axis: 'x', ratio: 62, first, second: { axis: 'y', ratio: 65, first: second, second: notes } },
    floating: [],
  }
}
const presets = [
  [
    { x: 0, y: 0.9, segment: 'bezier', out: [0.16, -0.28] },
    { x: 0.68, y: 0.21, segment: 'bezier', in: [-0.25, 0.09], out: [0.15, -0.054] },
    { x: 1, y: 0.3, in: [-0.08, -0.08] },
  ],
  [
    { x: 0, y: 0.85, segment: 'bezier', out: [0.24, 0] },
    { x: 0.5, y: 0.43, segment: 'bezier', in: [-0.2, 0.27], out: [0.2, -0.27] },
    { x: 1, y: 0.14, in: [-0.18, 0] },
  ],
  [
    { x: 0, y: 0.86 },
    { x: 0.38, y: 0.55 },
    { x: 0.75, y: 0.32 },
    { x: 1, y: 0.22 },
  ],
]
let theme = 'violet',
  lang = 'zh-CN',
  dock,
  curve,
  library,
  chosen = 0,
  points = presets[0]
const t = (zh, en) => (lang === 'en' ? en : zh)
function preview() {
  const view = document.createElement('div')
  view.className = 'preview'
  view.innerHTML = `<div class="legend"><strong>${t('听风亭', 'Wind pavilion')}</strong><span>${t('正立面 · 对称预览', 'Elevation · Mirrored')}</span></div>
 <svg class="stage" role="img" aria-label="${t('屋面曲线的立面预览', 'Elevation of the roof profile')}" viewBox="0 0 680 510">
 <defs>
 <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#cedcff" stroke-opacity=".085"/></pattern>
 <linearGradient id="tile" x2="0" y2="1"><stop stop-color="#98e4d8"/><stop offset=".47" stop-color="#4babae"/><stop offset="1" stop-color="#215b70"/></linearGradient>
 <linearGradient id="timber"><stop stop-color="#873f40"/><stop offset=".45" stop-color="#df805c"/><stop offset="1" stop-color="#924b43"/></linearGradient>
 <g id="post">
 <path d="M-10 248H10V399H-10Z" fill="url(#timber)"/>
 <path d="M-26 244H26L12 269H-12Z" fill="#b75844" stroke="#f1b775" stroke-width="3"/>
 <path d="M-13 390H13L18 410H-18Z" fill="#ada9bb" stroke="#efe1c6" stroke-width="3"/>
 </g>
 <g id="lamp"><path d="M0 250V321" stroke="#f2a660" stroke-width="3"/><rect x="-12" y="270" width="24" height="36" rx="11" fill="#f79259"/><ellipse cy="288" rx="6" ry="17" fill="#ffcb79"/><path d="M-7 270H7M-7 306H7" stroke="#fadb9b" stroke-width="4"/></g>
 <clipPath id="roofArea"><path class="mask"/></clipPath>
 <g id="wing"><path class="under" fill="#152133" stroke="#e69c60" stroke-width="2"/><path class="roof" fill="url(#tile)"/><g clip-path="url(#roofArea)"><path class="ribs" fill="none" stroke="#bbece9" stroke-opacity=".35" stroke-width="2"/></g><path class="edge" fill="none" stroke="#ffda9c" stroke-width="5" stroke-linecap="round"/></g>
 </defs>
 <rect x="-500" y="-500" width="1700" height="1600" fill="url(#grid)"/>
 <circle cx="490" cy="146" r="64" fill="#ffdfaa"/>
 <path d="M0 414L97 335L159 368L218 320L347 398L485 319L512 337L591 273L680 340V460H0" fill="#657594" opacity=".23"/>
 <path d="M36 435H644M340 35V469" stroke="#c7e4ef" stroke-dasharray="5 6" opacity=".35"/>
 <path d="M122 410H558L578 434H102Z" fill="#9792a9" stroke="#efd6ad" stroke-width="3"/>
 <path d="M253 410H427L444 434H236Z" fill="#d6c9bb"/><path d="M249 418H431M243 426H437" stroke="#807489" stroke-width="3"/>
 <path d="M150 266V240H530V266Z" fill="#953e36" stroke="#efaf73" stroke-width="4"/>
 ${[169, 246, 434, 511].map((x) => '<use href="#post" x="' + x + '"/>').join('')}
 <use href="#lamp" x="207"/><use href="#lamp" x="473"/>
 <g transform="translate(340 0)"><use href="#wing"/><use href="#wing" transform="scale(-1 1)"/><g class="peak"><path d="M-17 0Q0 -12 0 -36Q0 -12 17 0Z" fill="#ffc675"/><circle cy="-26" r="7" fill="#ffe6a6"/></g></g>
 </svg><div class="legend"><span>${t('半跨  3.00 m', 'Half span  3.00 m')}</span><div class="stats"></div></div>`
  function draw() {
    const path = (factor) => editor.curvePath(points, (x, y) => [280 * x * factor, 264 - 165 * y])
    const outline = path(1),
      first = points[0],
      last = points.at(-1)
    const end = ' Q226 242 184 241 H-1 Z'
    view.querySelector('.mask').setAttribute('d', outline + end)
    view.querySelector('.roof').setAttribute('d', outline + end)
    const base = view.querySelector('.under')
    base.setAttribute('d', outline + ' Q226 242 184 241 H-1')
    base.setAttribute('transform', 'translate(0 9)')
    view.querySelector('.edge').setAttribute('d', outline)
    view.querySelector('.ribs').setAttribute(
      'd',
      Array.from({ length: 17 }, (_, i) => {
        const x = (i + 1) * 12
        return 'M0 ' + (264 - 165 * first.y) + ' Q' + x * 0.55 + ' 209 ' + x + ' 251'
      }).join(' '),
    )
    view.querySelector('.peak').setAttribute('transform', 'translate(0 ' + (264 - 165 * first.y) + ')')
    view.querySelector('.stats').innerHTML =
      '<span>' +
      t('控制点 ', 'Points ') +
      '<b>' +
      points.length +
      '</b></span><span>' +
      t('高差 ', 'Rise ') +
      '<b>' +
      ((first.y - last.y) * 1.8).toFixed(2) +
      ' m</b></span>'
  }
  draw()
  return { view, draw }
}
function mount(focusLanguage = false) {
  dock?.cancelEdit()
  const layout = dock?.getLayout() ?? initial(),
    index = curve?.getSelection() ?? 1,
    options = curve?.getOptions() ?? { snap: true }
  dock?.destroy()
  curve?.destroy()
  library?.destroy?.()
  root.lang = lang
  setLocale(lang)
  const title = t('曲线工作台', 'Profile studio')
  document.querySelector('h1 span').textContent = title
  document.title = title + ' · Mors UI'
  const appearance = select({
    label: t('主题', 'Theme'),
    value: theme,
    size: 'compact',
    options: [
      { value: 'violet', label: t('暮紫', 'Violet') },
      { value: 'jade', label: t('松青', 'Jade') },
      { value: 'contrast', label: t('高对比', 'High contrast') },
    ],
    onChange: (v) => {
      theme = v
      setTheme(root, v)
    },
  })
  const language = select({
    size: 'compact',
    label: t('语言', 'Language'),
    value: lang,
    options: [
      { value: 'zh-CN', label: '简体中文' },
      { value: 'en', label: 'English' },
    ],
    onChange: (v) => {
      lang = v
      mount(true)
    },
  })
  const reset = button({
    label: t('重置布局', 'Reset layout'),
    size: 'compact',
    icon: 'reload',
    tone: 'plain',
    onClick: () => dock.setLayout(initial()),
  })
  document.querySelector('nav').replaceChildren(appearance, language, reset)
  const { view, draw } = preview()
  curve = editor.curveEditor({
    value: points,
    ...options,
    onChange: (value) => {
      points = value
      draw()
    },
  })
  curve.selectPoint(index)
  const tools = document.createElement('div')
  tools.className = 'tools'
  library = tree({
    value: String(chosen),
    label: t('轮廓预设', 'Profile presets'),
    items: [
      t('飞檐 · 起翘', 'Lifted eaves'),
      t('卷棚 · 圆脊', 'Rounded ridge'),
      t('折坡 · 直线', 'Straight slopes'),
    ].map((label, i) => ({ id: String(i), label })),
    onChange: (id) => {
      chosen = Number(id)
      points = presets[chosen]
      curve.setValue(points)
      curve.selectPoint(1)
      draw()
    },
  })
  tools.append(library)
  const guide = document.createElement('div')
  guide.className = 'notes'
  guide.innerHTML = t(
    '<p><b>曲线</b>　从屋脊画到檐口。选择圆点或菱形，用方向键微调，Shift 加速，Alt 暂停吸附。Esc 取消拖动。</p><p><b>面板</b>　拖到边缘分栏，中央合并。点右上角菜单浮动，拖标题到标签栏停靠。</p>',
    '<p><b>Profile</b>　Edit from ridge to eaves. Select a point or tangent and use arrows. Shift accelerates, Alt bypasses snapping. Esc cancels a drag.</p><p><b>Panels</b>　Drop on edges to split or in the center to merge. Float via the menu. Drag a title onto a tab bar to dock.</p>',
  )
  dock = editor.dockLayout({
    layout,
    panes: [
      { id: 'view', label: t('立面预览', 'Elevation'), content: view },
      { id: 'curve', label: t('屋面剖线', 'Roof profile'), content: curve },
      { id: 'presets', label: t('轮廓预设', 'Presets'), content: tools },
      { id: 'guide', label: t('操作说明', 'Help'), content: guide },
    ],
  })
  document.querySelector('main').replaceChildren(dock)
  if (focusLanguage) language.focus()
}
mount()
