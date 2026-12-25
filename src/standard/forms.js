import { msg } from './locale.js'
import { element, size, layout, icon } from '../core.js'
import { input, button, toggle, numberInput } from './controls.js'

export function enumInput({ options, value = 0, onChange, onCommit, disabled, label }) {
  const buttons = options.map((item) =>
    button({
      size: 'compact',
      tone: 'quiet',
      label: item.label,
      disabled: disabled || item.disabled,
      onClick() {
        setValue(value ^ item.value)
        onChange?.(value)
        onCommit?.(value)
      },
    }),
  )
  function setValue(v) {
    value = v
    buttons.forEach((b, i) =>
      b.setAttribute('aria-pressed', (v & options[i].value) === options[i].value),
    )
  }
  setValue(value)
  return Object.assign(layout('segment', buttons, { label, wrap: true }), {
    setValue,
    getValue: () => value,
  })
}
export function fileInput(opt = {}) {
  const el = size(element('label', 'morsFiles'), opt),
    picker = element('input'),
    out = element('span')
  picker.type = 'file'
  picker.accept = opt.accept || ''
  picker.multiple = !!opt.multiple
  picker.disabled = !!opt.disabled
  picker.setAttribute('aria-label', opt.label || msg('file'))
  el.append(icon('folder'), out, picker)
  let selected = []
  function setValue(files) {
    selected = Array.from(files).slice(0, opt.multiple ? undefined : 1)
    out.textContent = selected.map((f) => f.name).join(' · ') || opt.prompt || msg('dropFile')
    picker.value = ''
  }
  function choose(files) {
    if (opt.disabled) return
    const accept = picker.accept
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const valid = Array.from(files).filter(
      (f) =>
        !accept.length ||
        accept.some((rule) =>
          rule.startsWith('.')
            ? f.name.toLowerCase().endsWith(rule)
            : rule.endsWith('/*')
              ? f.type.startsWith(rule.slice(0, -1))
              : rule === f.type,
        ),
    )
    if (!valid.length) {
      opt.onReject?.(Array.from(files))
      return
    }
    setValue(valid)
    opt.onChange?.(selected.slice())
  }
  picker.onchange = () => choose(picker.files)
  el.ondragover = (e) => {
    e.preventDefault()
    el.classList.add('over')
  }
  el.ondragleave = () => el.classList.remove('over')
  el.ondrop = (e) => {
    e.preventDefault()
    el.classList.remove('over')
    choose(e.dataTransfer.files)
  }
  setValue(opt.value || [])
  return Object.assign(el, { getValue: () => selected.slice(), setValue })
}
export function pathInput(opt = {}) {
  const field = input({
    ...opt,
    type: 'text',
    size: opt.size || 'compact',
    label: opt.label || msg('path'),
  })
  // A pending picker belongs to the value and selection that opened it.
  let revision = 0,
    pending,
    disposed = false
  function replaceRequest(next) {
    const previous = pending
    pending = next
    revision++
    previous?.abort()
  }
  const invalidate = () => replaceRequest(undefined)
  // Revoke the old request before onChange can open another picker.
  field.addEventListener('input', invalidate, true)
  const setValue = (v) => {
    if (disposed) return
    invalidate()
    field.setValue(v ?? '')
  }
  function apply(v) {
    if (disposed || typeof v !== 'string' || opt.disabled) return
    setValue(v)
    const owner = revision
    opt.onChange?.(v, field)
    if (owner === revision && !disposed) opt.onCommit?.(v, field)
  }
  const browse = button({
    label: msg('browse'),
    icon: 'folder',
    iconOnly: true,
    size: 'compact',
    tone: 'quiet',
    disabled: opt.disabled || !opt.onBrowse,
  })
  browse.onclick = async () => {
    if (browse.disabled) return
    const request = new AbortController()
    replaceRequest(request)
    if (request.signal.aborted) return
    let result
    try {
      result = await opt.onBrowse(field.value, opt.mode || 'file', request.signal)
    } catch (error) {
      if (request.signal.aborted || error?.name === 'AbortError') return
      if (opt.onError) opt.onError(error)
      else console.error(error)
      return
    } finally {
      if (pending === request) pending = undefined
    }
    if (!request.signal.aborted) apply(result)
  }
  const el = layout('morsPath', [field, browse], { gap: 4 })
  el.ondragover = (e) => e.preventDefault()
  el.ondrop = (e) => {
    e.preventDefault()
    if (opt.disabled) return
    apply(
      opt.readDrop
        ? opt.readDrop(e.dataTransfer)
        : e.dataTransfer.getData('text/plain') || e.dataTransfer.files[0]?.name,
    )
  }
  return Object.assign(el, {
    setValue,
    getValue: () => field.value,
    cancelEdit() {
      invalidate()
      field.cancelEdit?.()
    },
    destroy() {
      if (disposed) return
      disposed = true
      browse.onclick = el.ondragover = el.ondrop = null
      browse.disabled = true
      field.removeEventListener('input', invalidate, true)
      invalidate()
      field.destroy()
      el.inert = true
    },
  })
}

// render receives a write callback. Nested editors report paths relative to their parent.
function fieldFor(value, write, label, render) {
  if (render) return render(value, write)
  const opt = { value, label, size: 'compact' }
  if (typeof value === 'boolean')
    return toggle({
      ...opt,
      onChange: (v) => write(v, [], { phase: 'update', source: 'input' }),
      onCommit: (v) => write(v, [], { phase: 'commit', source: 'input' }),
    })
  if (value && typeof value === 'object') {
    const make = Array.isArray(value) ? arrayInput : structInput
    return make({
      ...opt,
      onChange: write,
      onCommit: (v, path, event) => {
        if (event?.phase) write(v, path, event)
      },
    })
  }
  const report = (v, field, event) => write(v, [], event)
  const make = typeof value === 'number' ? numberInput : input
  return make({ ...opt, value: value ?? '', onChange: report, onCommit: report })
}
// Structural changes are atomic. Nested text and number fields retain their edit boundary.
function notifyCollection(opt, value, path, event) {
  if (event?.phase !== 'commit') opt.onChange?.(value, path, event)
  if (!event?.phase || event.phase === 'commit') opt.onCommit?.(value, path, event)
}
export function arrayEditor(opt = {}) {
  const el = element('div', 'morsCollection')
  const body = element('div', 'morsEntries')
  const add = button({
    size: 'compact',
    tone: 'quiet',
    label: opt.addLabel || msg('add'),
    icon: 'add',
    onClick: () => insert(opt.createItem?.() ?? ''),
  })
  let values = [],
    disposed = false
  function notify(path, event) {
    notifyCollection(opt, values.slice(), path, event)
  }
  const keyOf = opt.itemKey
  const indexOfKey = (key) => (keyOf ? values.findIndex((v) => Object.is(keyOf(v), key)) : -1)
  function updateOrder() {
    const entries = body.children
    for (let i = 0; i < entries.length; i++) {
      const item = entries[i]
      item.dataset.index = i
      item.children[1].disabled = opt.disabled || i === 0
      item.children[2].disabled = opt.disabled || i === entries.length - 1
      if (!opt.renderItem) {
        const label = (opt.label || msg('item')) + ' ' + (i + 1)
        const control = item.firstElementChild
        if (control.matches('input')) control.setAttribute('aria-label', label)
        else control.querySelector(':scope > input')?.setAttribute('aria-label', label)
      }
    }
    add.disabled = opt.disabled || values.length >= (opt.max ?? Infinity)
  }
  function insert(v) {
    if (disposed || opt.disabled || values.length >= (opt.max ?? Infinity)) return
    if (keyOf && indexOfKey(keyOf(v)) >= 0) throw new TypeError('Duplicate array item key')
    const item = entry(v, values.length)
    values.push(v)
    body.append(item)
    updateOrder()
    notify([values.length - 1], { action: 'insert' })
  }
  function remove(i) {
    if (disposed || opt.disabled || !Number.isInteger(i) || i < 0 || i >= values.length) return
    const item = body.children[i]
    const [v] = values.splice(i, 1)
    item.remove()
    item.firstElementChild.destroy?.()
    updateOrder()
    notify([i], { action: 'remove', removed: v })
  }
  function move(i, to) {
    if (
      disposed ||
      opt.disabled ||
      !Number.isInteger(i) ||
      !Number.isInteger(to) ||
      to < 0 ||
      to >= values.length ||
      i < 0 ||
      i >= values.length ||
      i === to
    )
      return
    values.splice(to, 0, values.splice(i, 1)[0])
    const target = body.children[to]
    if (i < to) target.after(body.children[i])
    else target.before(body.children[i])
    updateOrder()
    notify([to], { action: 'move', from: i })
  }
  function entry(v, i) {
    const item = element('div', 'morsEntry')
    const index = () => +item.dataset.index
    const write = (next, sub = [], event) => {
      if (disposed || opt.disabled || item.parentNode !== body) return
      const k = index()
      if (keyOf && !Object.is(keyOf(next), keyOf(values[k])) && indexOfKey(keyOf(next)) >= 0)
        throw new TypeError('Duplicate array item key')
      values[k] = next
      notify([k, ...(Array.isArray(sub) ? sub : [])], event)
    }
    const control =
      opt.renderItem?.(v, write, i) ?? fieldFor(v, write, (opt.label || msg('item')) + ' ' + (i + 1))
    item.append(control)
    for (const [glyph, title, action] of [
      ['up', msg('up'), () => move(index(), index() - 1)],
      ['down', msg('down'), () => move(index(), index() + 1)],
      ['remove', msg('delete'), () => remove(index())],
    ])
      item.append(
        button({
          size: 'compact',
          tone: 'quiet',
          icon: glyph,
          iconOnly: true,
          label: title,
          disabled: opt.disabled,
          onClick: () => {
            if (item.parentNode === body) action()
          },
        }),
      )
    return item
  }
  function releaseItems() {
    for (const item of body.children) item.firstElementChild.destroy?.()
  }
  function setValue(v) {
    if (disposed) return
    const next = (v ?? []).slice()
    if (keyOf && new Set(next.map(keyOf)).size !== next.length)
      throw new TypeError('Duplicate array item key')
    const nodes = next.map(entry)
    releaseItems()
    values = next
    body.replaceChildren(...nodes)
    updateOrder()
  }
  el.append(body, add)
  el.inert = !!opt.disabled
  setValue(opt.value ?? opt.items ?? [])
  return Object.assign(el, {
    getValue: () => values.slice(),
    setValue,
    cancelEdit() {
      for (const item of body.children) item.firstElementChild.cancelEdit?.()
    },
    insert,
    remove,
    move,
    removeByKey: (key) => remove(indexOfKey(key)),
    moveByKey: (key, to) => move(indexOfKey(key), to),
    destroy() {
      if (disposed) return
      disposed = true
      add.disabled = true
      releaseItems()
      el.inert = true
    },
  })
}
export function arrayInput(opt = {}) {
  return arrayEditor(opt)
}
export function dictInput(opt = {}) {
  function adapt(callback) {
    return (rows, [i, ...path], event) => {
      const key = !path.length && event?.action === 'remove' ? event.removed[0] : rows[i][0]
      callback?.(Object.fromEntries(rows), [key, ...path], event)
    }
  }
  const entries = arrayEditor({
    ...opt,
    value: [],
    createItem() {
      let key = 'key',
        i = 0
      const used = new Set(entries.getValue().map((pair) => pair[0]))
      while (used.has(key)) key = 'key' + ++i
      return [key, opt.createValue?.() ?? '']
    },
    renderItem([key, value], write) {
      const name = input({ value: key, size: 'compact', label: msg('key') })
      name.onchange = () => {
        const next = name.value.trim()
        if (!next || entries.getValue().some(([k]) => k === next && k !== key)) {
          name.value = key
          return
        }
        if (key === next) return
        const from = key
        key = next
        write([key, value], [], { action: 'rename', from })
      }
      const field = fieldFor(
        value,
        (v, path = [], event) => {
          value = v
          write([key, v], path, event)
        },
        key,
        opt.renderValue,
      )
      return Object.assign(layout('morsPair', [name, field], { gap: 4 }), {
        cancelEdit() {
          name.cancelEdit()
          field.cancelEdit?.()
        },
        destroy() {
          name.onchange = null
          name.destroy()
          field.destroy?.()
        },
      })
    },
    onChange: adapt(opt.onChange),
    onCommit: adapt(opt.onCommit),
  })
  const el = element('div', 'morsCollection')
  el.append(entries)
  function setValue(v) {
    entries.setValue(Object.entries(v ?? {}))
  }
  setValue(opt.value ?? {})
  return Object.assign(el, {
    setValue,
    getValue: () => Object.fromEntries(entries.getValue()),
    destroy: entries.destroy,
    cancelEdit: entries.cancelEdit,
  })
}
export function structInput(opt = {}) {
  const { value = {}, fields, disabled } = opt
  const el = element('div', 'morsStruct')
  el.inert = !!disabled
  let current,
    disposed = false
  function releaseRows() {
    for (const row of el.children) row.lastElementChild?.destroy?.()
  }
  function setValue(next) {
    if (disposed) return
    releaseRows()
    current = { ...next }
    const specs = fields ?? Object.keys(current).map((key) => ({ key }))
    el.replaceChildren(
      ...specs.map(({ key, label = key, render }) => {
        const title = element('span')
        title.textContent = label
        const control = fieldFor(
          current[key],
          (v, path = [], event) => {
            if (disposed || !el.contains(title)) return
            current = { ...current, [key]: v }
            notifyCollection(opt, { ...current }, [key, ...(Array.isArray(path) ? path : [])], event)
          },
          label,
          render,
        )
        return layout('morsStructRow', [title, control])
      }),
    )
  }
  setValue(value)
  return Object.assign(el, {
    setValue,
    getValue: () => ({ ...current }),
    destroy() {
      if (disposed) return
      disposed = true
      releaseRows()
      el.inert = true
    },
    cancelEdit() {
      for (const row of el.children) row.lastElementChild?.cancelEdit?.()
    },
  })
}
