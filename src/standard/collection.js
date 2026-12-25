import { controlEvents, element, icon, size } from '../core.js'

// Fixed-height rows. Scroll does not traverse the data set or recreate retained rows.
export function windowed(host, height, draw, overscan = 4, release = () => {}) {
  if (!Number.isFinite(height) || height <= 0) throw new RangeError('Expected positive row height')
  const body = element('div', 'morsWindow')
  host.append(body)
  let data = [],
    frame = 0,
    first = -1,
    last = -1
  const mounted = new Map()
  function paint() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    const start = Math.max(0, Math.floor(host.scrollTop / height) - overscan)
    const viewport = host.clientHeight || parseFloat(host.style.height) || 6 * height
    const end = Math.min(data.length, Math.ceil((host.scrollTop + viewport) / height) + overscan)
    if (start === first && end === last) return
    first = start
    last = end
    for (const [i, el] of mounted)
      if (i < start || i >= end) {
        release(el)
        el.remove()
        mounted.delete(i)
      }
    for (let i = start; i < end; i++) {
      if (mounted.has(i)) continue
      const el = draw(data[i], i)
      el.style.height = height + 'px'
      el.style.top = i * height + 'px'
      el.setAttribute('aria-posinset', i + 1)
      el.setAttribute('aria-setsize', data.length)
      mounted.set(i, el)
      body.insertBefore(el, body.children[i - start] || null)
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint)
  }
  const resize = new ResizeObserver(schedule)
  resize.observe(host)
  host.addEventListener('scroll', schedule, { passive: true })
  return {
    set(rows) {
      data = rows
      mounted.forEach(release)
      mounted.clear()
      body.replaceChildren()
      body.style.height = rows.length * height + 'px'
      first = -1
      paint()
    },
    reveal(i) {
      if (i < 0) return
      if (i * height < host.scrollTop) host.scrollTop = i * height
      else if ((i + 1) * height > host.scrollTop + host.clientHeight)
        host.scrollTop = (i + 1) * height - host.clientHeight
      paint()
    },
    mounted,
    destroy() {
      resize.disconnect()
      host.removeEventListener('scroll', schedule)
      cancelAnimationFrame(frame)
      mounted.forEach(release)
      mounted.clear()
      data = []
    },
  }
}
export function selection(multi = false) {
  let values = new Set(),
    anchor
  return {
    get: () => [...values],
    has: (key) => values.has(key),
    set(ids) {
      values = new Set(multi ? ids : ids.slice(-1))
      anchor = ids.at(-1)
    },
    choose(id, event, keys) {
      if (multi && event.shiftKey && anchor != null) {
        const i = keys.indexOf(anchor),
          j = keys.indexOf(id)
        if (i >= 0 && j >= 0) {
          values = new Set(keys.slice(Math.min(i, j), Math.max(i, j) + 1))
          return
        }
      }
      if (multi && (event.ctrlKey || event.metaKey)) {
        if (values.has(id)) values.delete(id)
        else values.add(id)
      } else values = new Set([id])
      anchor = id
    },
  }
}
export function list(opt) {
  const el = size(element('div', 'morsList'), opt)
  const events = controlEvents(el)
  el.tabIndex = 0
  el.setAttribute('role', 'listbox')
  const model = selection(opt.multi)
  model.set(opt.selected ?? (opt.value != null ? [opt.value] : []))
  if (opt.multi) el.setAttribute('aria-multiselectable', 'true')
  let rows = [],
    keys = [],
    cursor = 0
  if (opt.height) el.style.height = opt.height + 'px'
  const win = opt.virtual ? windowed(el, opt.rowHeight || 32, draw) : null
  function draw(item, i) {
    const line = element('div', 'morsListRow')
    line.dataset.index = i
    if (item.disabled) line.setAttribute('aria-disabled', 'true')
    else if (opt.draggable) line.draggable = true
    line.setAttribute('role', 'option')
    const child = opt.render?.(item, i)
    if (child != null) line.append(child)
    else {
      if (item.icon) line.append(icon(item.icon))
      line.append(item.label)
    }
    mark(line, i)
    return line
  }
  function mark(line, i) {
    line.setAttribute('aria-selected', model.has(keys[i]))
    line.classList.toggle('cursor', i === cursor)
  }
  function paint() {
    if (win) win.mounted.forEach(mark)
    else Array.from(el.children).forEach(mark)
  }
  function setItems(items) {
    rows = items
    keys = rows.map((r) => r.id)
    cursor = Math.max(0, keys.indexOf(model.get().at(-1)))
    if (win) win.set(rows)
    else el.replaceChildren(...rows.map(draw))
  }
  function select(i, event) {
    if (!rows[i] || rows[i].disabled) return
    cursor = i
    model.choose(keys[i], event, keys)
    paint()
    opt.onChange?.(keys[i], rows[i], model.get())
  }
  events.on(el, 'click', (e) => {
    const row = e.target.closest('.morsListRow')
    if (row && row.closest('.morsList') === el) select(+row.dataset.index, e)
  })
  events.on(el, 'keydown', (e) => {
    if (e.target !== el) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      select(cursor, e)
      return
    }
    const target = { ArrowDown: cursor + 1, ArrowUp: cursor - 1, Home: 0, End: rows.length - 1 }[e.key]
    if (target === undefined || !rows.length) return
    e.preventDefault()
    cursor = Math.min(rows.length - 1, Math.max(0, target))
    if (win) win.reveal(cursor)
    else el.children[cursor]?.scrollIntoView({ block: 'nearest' })
    if (e.shiftKey || !opt.multi) select(cursor, e)
    else paint()
  })
  setItems(opt.items)
  return Object.assign(el, {
    setItems,
    getSelection: model.get,
    setSelection(ids) {
      model.set(ids)
      cursor = Math.max(0, keys.indexOf(model.get().at(-1)))
      paint()
    },
    destroy() {
      events.destroy()
      win?.destroy()
    },
  })
}
export function table({ rows, columns, label = 'Table', onSort }) {
  const el = size(element('div', 'morsTable'), { label }),
    grid = element('table'),
    body = grid.createTBody(),
    head = grid.createTHead().insertRow()
  let key,
    dir = 1
  function paint() {
    const data = key
      ? [...rows].sort(
          (a, b) => dir * String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true }),
        )
      : rows
    body.replaceChildren(
      ...data.map((row) => {
        const tr = element('tr')
        for (const col of columns)
          tr.insertCell().append(col.render?.(row) ?? String(row[col.key] ?? ''))
        return tr
      }),
    )
  }
  for (const col of columns) {
    const th = element('th')
    th.scope = 'col'
    if (col.sortable) {
      const b = element('button')
      b.type = 'button'
      b.textContent = col.label
      b.onclick = () => {
        dir = key === col.key ? -dir : 1
        key = col.key
        for (const cell of head.cells) cell.removeAttribute('aria-sort')
        th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending')
        paint()
        onSort?.(key, dir)
      }
      th.append(b)
    } else th.textContent = col.label
    head.append(th)
  }
  el.append(grid)
  paint()
  return Object.assign(el, {
    setRows(next) {
      rows = next
      paint()
    },
  })
}
