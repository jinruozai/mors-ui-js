import * as ui from '../src/standard/index.js'
import { dataGrid, propertyForm, changeReview } from '../src/editor/index.js'

// The host owns the example data, history and baseline. All inputs are public controls.
export function mountSheet(root, inspector) {
  const kinds = ['结晶', '星体', '能量']
  const names = [
    '晨曦水晶',
    '静海月牙',
    '暮色星环',
    '蓝焰星芒',
    '流光晶簇',
    '雾影月华',
    '熔岩行星',
    '极光闪电',
    '夜幕冰棱',
    '月湾残片',
    '琥珀星云',
    '逐日星火',
    '翡翠原石',
    '新月碎片',
    '银沙星环',
    '雷鸣电弧',
    '幽蓝石英',
    '绯红月轮',
  ]
  const art = ['gem', 'moon', 'planet', 'bolt']
  const bounded = (max) => (raw) => {
    const n = Number(raw)
    return raw.trim() && Number.isInteger(n) && n >= 0 && n <= max ? n : undefined
  }
  const columns = [
    { key: 'id', label: '编号', width: 66, readOnly: true },
    { key: 'name', label: '道具名称', parse: (s) => s.trim() || undefined },
    { key: 'kind', label: '类别', width: 92, parse: (s) => (kinds.includes(s) ? s : undefined) },
    { key: 'level', label: '等级', width: 82, parse: bounded(99) },
    { key: 'price', label: '售价', width: 94, parse: bounded(9999) },
    { key: 'chance', label: '掉落率 (%)', width: 110, parse: bounded(100) },
  ]
  let rows = names.map((name, i) => ({
    name,
    id: 1001 + i,
    kind: kinds[[0, 1, 1, 2][i % 4]],
    level: 1 + Math.floor(i / 2),
    price: 120 + i * 35 + (i % 3) * 50,
    chance: 48 - (i % 5) * 5 - i,
  }))
  let baseline = rows,
    active = 0,
    edits = []
  const history = [],
    future = []
  const count = ui.badge({ text: rows.length })
  const status = ui.text({ size: 'compact' })
  status.setAttribute('role', 'status')
  const chart = ui.seriesChart({ series: [], min: 0, label: '掉落率' })
  const title = ui.text({ size: 'large', weight: 600 })
  const subtitle = ui.text({ size: 'compact' })
  const glyph = ui.icon('gem')
  glyph.setAttribute('viewBox', '0 0 64 64')
  glyph.setAttribute('class', 'sheetArt')
  const form = propertyForm({
    value: rows[0],
    groups: [
      {
        label: '道具属性',
        fields: [
          { key: 'name', label: '名称', kind: 'text', validate: (s) => (!s.trim() ? '请输入名称' : '') },
          { key: 'kind', label: '类别', kind: 'select', options: kinds },
          { key: 'level', label: '等级', kind: 'number', min: 0, max: 99 },
          { key: 'price', label: '售价', kind: 'number', min: 0, max: 9999 },
          { key: 'chance', label: '掉落率', kind: 'number', min: 0, max: 100, suffix: '%' },
        ],
      },
    ],
    onCommit(key, value) {
      if (Object.is(rows[active][key], value)) return
      const next = rows.slice()
      next[active] = { ...next[active], [key]: value }
      record(next)
    },
  })
  const grid = dataGrid({
    rows,
    columns,
    height: 416,
    label: '道具表',
    onSelectionChange(index) {
      if (index !== active) {
        active = index
        inspect()
      }
    },
    onCommit(next) {
      record(next, false)
    },
  })
  function inspect() {
    const item = rows[active]
    form.setTargets([item])
    title.textContent = item.name
    subtitle.textContent = item.kind + '  /  ' + item.id
    glyph.firstChild.setAttribute('href', '#' + art[active % 4])
  }
  function record(next, refresh = true) {
    history.push(rows)
    if (history.length > 100) history.shift()
    future.length = 0
    rows = next
    sync(refresh)
  }
  function travel(from, to) {
    if (!from.length) return
    to.push(rows)
    rows = from.pop()
    sync()
  }
  const tool = (label, icon, onClick) =>
    ui.button({ label, icon, onClick, size: 'compact', tone: 'quiet', iconOnly: true })
  const undo = tool('撤销', 'undoGlyph', () => travel(history, future))
  const redo = tool('重做', 'undoGlyph', () => travel(future, history))
  redo.firstChild.style.transform = 'scaleX(-1)'
  const find = ui.menuButton({
    label: '定位道具',
    icon: 'search',
    size: 'compact',
    tone: 'quiet',
    search: true,
    items: () =>
      rows.map((r, i) => ({ index: i, label: r.name, keywords: String(r.id), checked: i === active })),
    onSelect({ index }) {
      active = index
      grid.select(index, 1)
      inspect()
    },
  })
  const review = ui.button({
    label: '审阅变更',
    size: 'compact',
    tone: 'primary',
    onClick() {
      const panel = ui.drawer({
        label: '审阅变更',
        content: changeReview({
          changes: edits,
          onApply(changes) {
            baseline = baseline.slice()
            for (const { index, key, after } of changes)
              baseline[index] = { ...baseline[index], [key]: after }
            panel.close()
            sync(false)
            ui.toast('已将 ' + changes.length + ' 项变更应用到本次预览')
          },
        }),
        onClose: () => panel.remove(),
      })
      document.body.append(panel)
      panel.showModal()
    },
  })
  function sync(refresh = true) {
    if (refresh) grid.setRows(rows)
    inspect()
    undo.disabled = !history.length
    redo.disabled = !future.length
    edits = rows.flatMap((item, index) =>
      columns
        .filter((c) => item[c.key] !== baseline[index][c.key])
        .map(({ key, label }) => ({
          index,
          key,
          label: item.id + ' · ' + label,
          before: baseline[index][key],
          after: item[key],
        })),
    )
    status.textContent = edits.length ? edits.length + ' 项待审阅' : '无待审阅变更'
    review.disabled = !edits.length
    chart.setValue([{ label: '掉落率', values: rows.map((item) => item.chance) }])
  }
  const heading = ui.row([
    ui.icon('grid'),
    ui.text({ text: '道具表', size: 'large', weight: 600 }),
    count,
  ])
  const tools = ui.toolbar([find, undo, redo, review], { label: '表格操作', gap: 4 })
  const bar = ui.row([heading, tools], { wrap: true })
  const note = ui.row(
    [ui.text({ text: '双击或 F2 编辑 · Shift 扩选 · 支持粘贴多行', size: 'compact' }), status],
    { wrap: true },
  )
  bar.classList.add('sheetBar')
  note.classList.add('sheetBar')
  root.append(ui.panel([bar, grid, note], { gap: 10 }))
  inspector.append(
    ui.panel(
      [
        ui.row([glyph, ui.stack([title, subtitle], { gap: 4 })], { gap: 16 }),
        form,
        ui.divider({ label: '掉落率分布' }),
        chart,
      ],
      { gap: 17 },
    ),
  )
  sync(false)
}
