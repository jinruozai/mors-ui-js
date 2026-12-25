import { msg } from '../standard/locale.js'
import { element, icon } from '../core.js'
import { button, input, textarea, segment, row, stack } from '../standard/controls.js'
import { toolbar } from '../standard/composition.js'
import { badge, image } from '../standard/display.js'
import { list, windowed } from '../standard/collection.js'
import { pathInput } from '../standard/forms.js'
import { menuButton } from '../standard/overlay.js'

export function resourceImagePreview(item) {
  if (item.thumbnail)
    return image({ src: item.thumbnail, alt: item.label, width: 32, height: 32, fit: 'contain' })
  return icon(item.icon || (item.folder ? 'folder' : 'file'))
}
export function collectionBrowser(opt) {
  const el = element('div', 'morsBrowser')
  el.inert = !!opt.disabled
  let entries = opt.entries,
    order = 'name',
    mode = opt.view || 'list',
    query = '',
    selected = opt.selected ?? []
  const empty = element('div', 'morsBrowserEmpty')
  empty.textContent = opt.empty || msg('noMatches')
  const items = list({
    label: opt.label || msg('resource'),
    items: [],
    multi: opt.multi,
    draggable: opt.draggable !== false,
    selected,
    render(item) {
      const face = opt.renderPreview?.(item) ?? resourceImagePreview(item)
      const title = element('span')
      title.textContent = item.label
      title.title = item.path || item.label
      return row([face, title], { gap: 8 })
    },
    onChange: (id, item, ids) => {
      selected = ids
      opt.onChange?.(id, item, ids)
    },
  })
  let visible = []
  function paint() {
    visible = entries.filter((item) =>
      (item.label + ' ' + (item.path || '')).toLowerCase().includes(query),
    )
    if (order !== 'source')
      visible.sort(
        (a, b) =>
          Number(!!b.folder) - Number(!!a.folder) ||
          (order === 'size'
            ? (b.size || 0) - (a.size || 0)
            : a.label.localeCompare(b.label, undefined, { numeric: true })),
      )
    items.setItems(visible)
    items.classList.toggle('tiles', mode === 'grid')
    empty.hidden = !!visible.length
  }
  const search = input({
    label: msg('searchAssets'),
    size: 'compact',
    type: 'search',
    placeholder: msg('searchAssets'),
    onChange: setFilter,
  })
  const views = segment({
    label: msg('view'),
    value: mode,
    options: [
      { label: msg('list'), value: 'list' },
      { label: msg('grid'), value: 'grid' },
    ],
    onChange: (v) => {
      mode = v
      paint()
      opt.onView?.(v)
    },
  })
  const sort = button({
    label: msg('sortSize'),
    icon: 'down',
    size: 'compact',
    iconOnly: true,
    pressed: false,
    tone: 'quiet',
    onChange: (on) => {
      order = on ? 'size' : 'name'
      paint()
    },
  })
  if (opt.toolbar !== false)
    el.append(toolbar([search, views, sort], { label: msg('browseTools'), gap: 4 }))
  items.ondblclick = (e) => {
    const line = e.target.closest('[data-index]')
    if (line && !visible[+line.dataset.index]?.disabled) opt.onOpen?.(visible[+line.dataset.index])
  }
  items.onkeydown = (e) => {
    if (e.key === 'Enter') {
      const item = visible.find((item) => item.id === selected.at(-1) && !item.disabled)
      if (item) opt.onOpen?.(item)
    }
  }
  if (opt.draggable !== false) {
    items.ondragstart = (e) => {
      const node = e.target.closest('[data-index]')
      if (node)
        e.dataTransfer.setData(
          'text/plain',
          visible[+node.dataset.index].path || visible[+node.dataset.index].id,
        )
    }
  }
  if (opt.onDrop) {
    items.ondragover = (e) => e.preventDefault()
    items.ondrop = (e) => {
      e.preventDefault()
      opt.onDrop(e.dataTransfer, visible[e.target.closest('[data-index]')?.dataset.index])
    }
  }
  function setFilter(term) {
    search.value = term
    query = term.toLowerCase().trim()
    paint()
  }
  function setSelection(ids) {
    selected = ids.slice()
    items.setSelection(ids)
  }
  el.append(items, empty)
  order = opt.sort || 'name'
  paint()
  return Object.assign(el, {
    setFilter,
    setSelection,
    getSelection: () => selected.slice(),
    getVisible: () => visible.slice(),
    setEntries(next) {
      entries = next
      setSelection(selected.filter((id) => entries.some((e) => e.id === id)))
      paint()
    },
  })
}
export function fileBrowser(opt) {
  const el = collectionBrowser(opt)
  el.classList.add('morsFileBrowser')
  return el
}
export function resourceField({
  items,
  value,
  label = msg('selectAsset'),
  onChange,
  onCommit,
  renderPreview,
  disabled,
  accept,
}) {
  const el = menuButton({
    size: 'compact',
    label,
    disabled,
    search: true,
    items: () =>
      items.filter((item) => !accept || accept(item)).map((item) => ({ ...item, keywords: item.path })),
    onSelect: choose,
  })
  function setValue(id) {
    el.cancelEdit()
    const item = items.find((item) => item.id === id)
    value = item?.id
    el.replaceChildren(
      item ? (renderPreview?.(item) ?? resourceImagePreview(item)) : icon('folder'),
      item?.label || label,
      icon('down'),
    )
    el.title = item?.path || item?.label || label
  }
  function choose(item) {
    setValue(item.id)
    onChange?.(value)
    onCommit?.(value)
  }
  el.classList.add('morsResource')
  el.ondragover = (e) => e.preventDefault()
  el.ondrop = (e) => {
    e.preventDefault()
    const path = e.dataTransfer.getData('text/plain')
    const item = items.find((x) => x.path === path || x.id === path)
    if (item && !item.disabled && !el.disabled && (!accept || accept(item))) choose(item)
  }
  setValue(value)
  const destroy = el.destroy
  return Object.assign(el, {
    setValue,
    getValue: () => value,
    destroy() {
      el.ondragover = el.ondrop = null
      destroy()
    },
  })
}
export function filePathInput(opt = {}) {
  const preview = element('div', 'morsPathFace')
  let lease,
    previewRevision = 0,
    disposed = false
  function release() {
    const previous = lease
    lease = undefined
    previous?.dispose?.()
  }
  function show(path) {
    if (disposed) return
    // A host callback can synchronously replace or destroy the field.
    const owner = ++previewRevision
    release()
    if (disposed || owner !== previewRevision) return
    const next = opt.preview?.(path)
    if (disposed || owner !== previewRevision) return next?.dispose?.()
    lease = next
    preview.replaceChildren(lease?.node ?? lease ?? icon('file'))
  }
  const control = pathInput({
    ...opt,
    onChange: (v, field, event) => {
      show(v)
      opt.onChange?.(v, field, event)
    },
  })
  const el = row([preview, control], { gap: 6 })
  el.classList.add('morsFilePath')
  const actions = (opt.actions ?? []).map((action) => {
    const trigger = button({
      size: 'compact',
      tone: 'quiet',
      iconOnly: !!action.icon,
      label: action.label,
      icon: action.icon,
      disabled: opt.disabled,
    })
    trigger.onclick = () => {
      if (!trigger.disabled) action.run(control.getValue())
    }
    return trigger
  })
  el.append(...actions)
  show(opt.value || '')
  return Object.assign(el, {
    setValue(v) {
      control.setValue(v)
      show(v)
    },
    getValue: control.getValue,
    cancelEdit: control.cancelEdit,
    destroy() {
      if (disposed) return
      disposed = true
      for (const action of actions) {
        action.onclick = null
        action.disabled = true
      }
      try {
        control.destroy()
      } finally {
        el.inert = true
        release()
      }
    },
  })
}
export function codeInput(opt = {}) {
  const el = element('div', 'morsCode'),
    lines = element('pre'),
    layer = element('pre')
  const field = textarea({
    ...opt,
    onChange(value, control, event) {
      paint()
      opt.onChange?.(value, control, event)
    },
    label: opt.label || msg('code'),
    value: opt.value,
    rows: opt.rows ?? 5,
    disabled: opt.disabled,
  })
  field.wrap = 'off'
  field.spellcheck = false
  field.readOnly = !!opt.readOnly
  lines.setAttribute('aria-hidden', 'true')
  layer.setAttribute('aria-hidden', 'true')
  function paint() {
    const value = field.value
    lines.textContent = Array.from({ length: value.split('\n').length }, (_, i) => i + 1).join('\n')
    const tokens = value.split(
      /(\/\/[^\n]*|#[^\n]*|"[^"\n]*"|'[^'\n]*'|\b(?:function|var|const|let|return|if|else|true|false|extends|class|func|import|export|new|await|async)\b|\b\d+(?:\.\d+)?\b)/g,
    )
    const part = document.createDocumentFragment()
    tokens.forEach((token, i) => {
      if (i % 2 === 0) {
        part.append(token)
        return
      }
      const mark = element('span')
      mark.dataset.token = /^[#/]/.test(token)
        ? 'comment'
        : /^['"]/.test(token)
          ? 'string'
          : /^\d/.test(token)
            ? 'number'
            : 'keyword'
      mark.textContent = token
      part.append(mark)
    })
    layer.replaceChildren(part)
    sync()
  }
  function sync() {
    lines.style.transform = 'translateY(' + -field.scrollTop + 'px)'
    layer.style.transform = 'translate(' + -field.scrollLeft + 'px,' + -field.scrollTop + 'px)'
  }
  field.onscroll = sync
  const wrap = element('div')
  wrap.append(layer, field)
  el.append(lines, wrap)
  paint()
  return Object.assign(el, {
    getValue: () => field.value,
    setValue(v) {
      field.setValue(v)
      paint()
    },
    cancelEdit: field.cancelEdit,
    destroy() {
      field.onscroll = null
      field.destroy()
      el.inert = true
    },
  })
}

// A cell edit or rectangular paste publishes a single batch. The host owns persistence.
export function dataGrid({
  rows,
  columns,
  readOnly = false,
  height = 210,
  onChange,
  onCommit,
  onSelectionChange,
  label = msg('dataGrid'),
}) {
  const el = element('div', 'morsDataGrid'),
    header = element('div'),
    viewport = element('div')
  el.setAttribute('role', 'grid')
  el.setAttribute('aria-label', label)
  const width = columns.map((c) => (c.width ? c.width + 'px' : 'minmax(92px, 1fr)')).join(' ')
  el.style.setProperty('--cols', width)
  header.className = 'morsGridHeader'
  header.setAttribute('role', 'row')
  for (const col of columns) {
    const cell = element('span')
    cell.setAttribute('role', 'columnheader')
    cell.textContent = col.label
    header.append(cell)
  }
  viewport.tabIndex = 0
  viewport.className = 'morsGridBody'
  viewport.style.height = height + 'px'
  el.append(header, viewport)
  let start = [0, 0],
    end = [0, 0],
    editing
  function releaseEditor() {
    if (!editing) return
    const field = editing
    editing = null
    field.onblur = field.onkeydown = null
    field.destroy()
  }
  const win = windowed(viewport, 32, draw, 4, (line) => {
    if (editing && line.contains(editing)) releaseEditor()
  })
  const valueAt = (r, c) => String(rows[r]?.[columns[c].key] ?? '')
  function range() {
    return [
      Math.min(start[0], end[0]),
      Math.min(start[1], end[1]),
      Math.max(start[0], end[0]),
      Math.max(start[1], end[1]),
    ]
  }
  function draw(item, r) {
    const line = element('div', 'morsDataRow')
    line.setAttribute('role', 'row')
    line.setAttribute('aria-rowindex', r + 2)
    columns.forEach((col, c) => {
      const cell = element('span')
      cell.setAttribute('role', 'gridcell')
      cell.dataset.row = r
      cell.dataset.col = c
      cell.textContent = valueAt(r, c)
      line.append(cell)
    })
    mark(line, r)
    return line
  }
  function mark(line, r) {
    const [a, b, x, y] = range()
    Array.from(line.children).forEach((cell, c) =>
      cell.setAttribute('aria-selected', r >= a && r <= x && c >= b && c <= y),
    )
  }
  function select(r, c, extend = false) {
    if (!rows[r] || !columns[c]) return
    end = [r, c]
    if (!extend) start = end
    win.reveal(r)
    win.mounted.forEach(mark)
    win.mounted.get(r)?.children[c].scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  function choose(r, c, extend) {
    if (!rows[r] || !columns[c]) return
    select(r, c, extend)
    onSelectionChange?.(r, c, range())
  }
  function setRows(next) {
    rows = next
    if (Math.max(start[0], end[0]) >= rows.length) start = end = [0, 0]
    win.set(rows)
    el.setAttribute('aria-rowcount', rows.length + 1)
  }
  function apply(matrix) {
    const [a, b] = range(),
      next = rows.slice(),
      edits = []
    if (readOnly) return
    matrix.forEach((line, i) =>
      line.forEach((str, j) => {
        const row = a + i,
          col = columns[b + j]
        if (!next[row] || !col || col.readOnly) return
        const previous = next[row][col.key]
        let value = str
        if (col.parse) value = col.parse(str)
        else if (typeof previous === 'number') value = str.trim() ? Number(str) : undefined
        else if (typeof previous === 'boolean')
          value = /^(true|false)$/i.test(str) ? str.toLowerCase() === 'true' : undefined
        if (typeof value === 'number' && !Number.isFinite(value)) return
        if (value === undefined || Object.is(value, next[row][col.key])) return
        edits.push({ row, key: col.key, value, previous: next[row][col.key] })
        next[row] = { ...next[row], [col.key]: value }
      }),
    )
    if (!edits.length) return
    setRows(next)
    onChange?.(next, edits)
    onCommit?.(next, edits)
  }
  function edit() {
    const [r, c] = end,
      cell = win.mounted.get(r)?.children[c]
    if (!cell || readOnly || columns[c].readOnly || editing) return
    select(r, c)
    const field = input({ value: valueAt(r, c), size: 'compact', label: columns[c].label })
    editing = field
    function finish(commit) {
      if (editing !== field) return
      const value = field.value
      releaseEditor()
      cell.textContent = valueAt(r, c)
      if (commit) apply([[value]])
    }
    field.onblur = () => finish(true)
    field.onkeydown = (e) => {
      if (!e.isComposing && ['Escape', 'Enter'].includes(e.key)) {
        e.preventDefault()
        e.stopPropagation()
        finish(e.key === 'Enter')
        viewport.focus({ preventScroll: true })
      }
    }
    cell.replaceChildren(field)
    field.select()
  }
  viewport.onmousedown = (e) => {
    const cell = e.target.closest('[data-row]')
    if (!cell || e.target === editing) return
    e.preventDefault()
    viewport.focus({ preventScroll: true })
    choose(+cell.dataset.row, +cell.dataset.col, e.shiftKey)
  }
  viewport.ondblclick = edit
  viewport.onkeydown = (e) => {
    if (e.target !== viewport) return
    const [r, c] = end
    const target = {
      ArrowLeft: [r, c - 1],
      ArrowRight: [r, c + 1],
      ArrowUp: [r - 1, c],
      ArrowDown: [r + 1, c],
    }[e.key]
    if (target) {
      e.preventDefault()
      choose(...target, e.shiftKey)
    }
    if (['Enter', 'F2'].includes(e.key)) {
      e.preventDefault()
      edit()
    }
  }
  viewport.onpaste = (e) => {
    if (e.target !== viewport || readOnly) return
    e.preventDefault()
    apply(
      e.clipboardData
        .getData('text/plain')
        .replace(/\r/g, '')
        .replace(/\n$/, '')
        .split('\n')
        .map((s) => s.split('\t')),
    )
  }
  viewport.oncopy = (e) => {
    if (e.target !== viewport || !rows.length) return
    const [a, b, x, y] = range()
    e.preventDefault()
    e.clipboardData.setData(
      'text/plain',
      rows
        .slice(a, x + 1)
        .map((row) =>
          columns
            .slice(b, y + 1)
            .map((col) => String(row[col.key] ?? ''))
            .join('\t'),
        )
        .join('\n'),
    )
  }
  viewport.onscroll = () => {
    header.scrollLeft = viewport.scrollLeft
  }
  setRows(rows)
  return Object.assign(el, {
    select,
    setRows,
    getRows: () => rows.slice(),
    destroy() {
      viewport.onmousedown = viewport.ondblclick = viewport.onkeydown = null
      viewport.onpaste = viewport.oncopy = viewport.onscroll = null
      if (editing) {
        const cell = editing.parentElement
        releaseEditor()
        cell.textContent = valueAt(+cell.dataset.row, +cell.dataset.col)
      }
      win.destroy()
      el.inert = true
    },
  })
}

export function changeReview({ changes, onApply }) {
  const checked = new Set()
  const apply = button({
    label: msg('apply'),
    tone: 'primary',
    size: 'compact',
    disabled: true,
    onClick: () => onApply?.(changes.filter((_, i) => checked.has(i))),
  })
  const el = stack([
    ...changes.map((change, i) => {
      const toggle = button({
        label: change.label,
        pressed: false,
        tone: 'quiet',
        size: 'compact',
        onChange: (on) => {
          if (on) checked.add(i)
          else checked.delete(i)
          apply.disabled = !checked.size
        },
      })
      return row(
        [
          toggle,
          badge({ text: String(change.before), tone: 'error' }),
          icon('right'),
          badge({ text: String(change.after), tone: 'success' }),
        ],
        { gap: 5, wrap: true },
      )
    }),
    apply,
  ])
  return el
}
