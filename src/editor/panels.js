import { resourceField, filePathInput, codeInput } from './workspace.js'
import { curveInput, gradientInput, anchorPicker } from './fields.js'
import { arrayInput, dictInput, structInput, enumInput, pathInput } from '../standard/forms.js'
import { element, icon } from '../core.js'
import {
  tree,
  button,
  numberInput,
  vectorInput,
  toggle,
  slider,
  input,
  select,
  colorInput,
  disclosure,
  toolbar,
} from '../standard/index.js'

// These adapters deliberately do not own project data or access the file system.
export function fileTree(opt) {
  return tree({
    size: 'compact',
    label: 'Files',
    renderIcon: (item) => item.icon ?? (item.children ? 'folder' : 'file'),
    ...opt,
  })
}
export function sceneTree(opt) {
  const visibility = new Map()
  function isVisible(item) {
    return visibility.get(item.id) ?? item.visible ?? true
  }
  const el = tree({
    size: 'compact',
    label: 'Scene',
    renderIcon: (item) => item.icon ?? (item.children ? 'layers' : 'cube'),
    renderAction(item) {
      if (item.selectable === false || item.hideAction) return null
      const action = button({
        size: 'compact',
        tone: 'quiet',
        iconOnly: true,
        label: item.label,
        onClick: () => {
          const next = !isVisible(item)
          el.setVisible(item.id, next)
          opt.onVisibilityChange?.(item.id, next, item)
        },
      })
      action.classList.add('morsEye')
      paint(action, item.label, isVisible(item))
      return action
    },
    ...opt,
  })
  function paint(action, label, shown) {
    action.dataset.shown = String(shown)
    const text = opt.visibilityLabel?.(label, shown) ?? (shown ? 'Hide ' : 'Show ') + label
    action.setAttribute('aria-label', text)
    action.title = text
    action.replaceChildren(icon(shown ? 'eye' : 'eyeOff'))
  }
  const setItems = el.setItems
  el.setItems = (items) => {
    visibility.clear()
    setItems(items)
  }
  el.setVisible = (id, shown) => {
    visibility.set(id, shown)
    const node = el.querySelector('[data-id="' + CSS.escape(id) + '"]')
    const action = node?.querySelector(':scope > .morsTreeRow .morsEye')
    if (action && action.dataset.shown !== String(shown))
      paint(action, node.getAttribute('aria-label'), shown)
  }
  return el
}

const factories = {
  toggle,
  array: arrayInput,
  dict: dictInput,
  struct: structInput,
  flags: enumInput,
  path: pathInput,
  resource: resourceField,
  filePath: filePathInput,
  code: codeInput,
  curve: curveInput,
  gradient: gradientInput,
  anchor: anchorPicker,
  slider,
  number: numberInput,
  vector: vectorInput,
  text: input,
  select,
  color: colorInput,
}
export function propertyField({ kind, label, render, ...opt }) {
  const factory = render ?? factories[kind]
  if (!factory) throw new TypeError('Unknown property kind: ' + kind)
  const settings = { size: 'compact', boxed: true, ...opt, label }
  if (['array', 'dict', 'struct', 'flags', 'anchor'].includes(kind))
    settings.onChange = (value, path) => {
      opt.onChange?.(value, path)
      opt.onCommit?.(value, path)
    }
  const control = factory(settings)
  let row = control
  if (!control.classList.contains('morsChoice')) {
    row = element('div')
    const title = element('span')
    title.textContent = label
    row.append(title, control)
  }
  row.classList.add('morsProperty')
  if (['array', 'dict', 'struct', 'code', 'curve', 'gradient'].includes(kind))
    row.classList.add('wideProperty')
  if (!control.setValue)
    control.setValue = (value) => {
      control.value = value
    }
  if (kind === 'text' || kind === 'select')
    control.addEventListener('change', () => opt.onCommit?.(control.value, control))
  if (row !== control && control.destroy) row.destroy = () => control.destroy()
  if (row !== control) row.setValue = (value) => control.setValue(value)
  return row
}

export function inspector(options) {
  return propertyForm(options)
}

// Keep caller-owned data immutable. Only copy the changed path for each selected object.
function readPath(object, path) {
  return path.reduce((item, k) => item?.[k], object)
}
function patch(object, [key, ...rest], value) {
  if (key === undefined) return value
  const next = Array.isArray(object) ? object.slice() : { ...object }
  Object.defineProperty(next, key, {
    value: patch(object?.[key], rest, value),
    writable: true,
    configurable: true,
    enumerable: true,
  })
  return next
}
export function propertyForm({
  groups,
  value = {},
  targets = [value],
  defaults = {},
  onChange,
  onCommit,
  onMutation,
  onError,
}) {
  const el = element('div', 'morsInspector'),
    fields = new Map()
  let current = targets.slice(),
    committed = current
  function setTargets(next) {
    current = next.slice()
    committed = current
    for (const f of fields.values()) f.refresh()
  }
  for (const group of groups) {
    const children = group.fields.map(({ key, path = key.split('.'), validate, ...spec }) => {
      if (fields.has(key)) throw new TypeError('Duplicate property key: ' + key)
      const wrap = element('div', 'morsPropertyWrap'),
        error = element('small'),
        hint = element('span')
      hint.textContent = '多值'
      hint.className = 'morsMixed'
      error.setAttribute('role', 'alert')
      const read = (target) => readPath(target, path) ?? spec.value
      function feedback(next) {
        const message = validate?.(next, current) || ''
        error.textContent = message
        error.hidden = !message
        wrap.classList.toggle('invalid', !!message)
        return !message
      }
      function change(next, control) {
        if (!feedback(next)) return
        current = current.map((target) => patch(target, path, next))
        hint.hidden = true
        spec.onChange?.(next, control)
        onChange?.(key, next, current[0])
      }
      function commit(next, control) {
        if (!feedback(next)) {
          current = committed
          onError?.(key, error.textContent)
          return
        }
        const previous = committed
        committed = current = current.map((target) => patch(target, path, next))
        hint.hidden = true
        onMutation?.({ key, path, value: next, targets: current.slice(), previous: previous.slice() })
        spec.onCommit?.(next, control)
        onCommit?.(key, next, current[0])
      }
      const row = propertyField({
        ...spec,
        value: read(current[0]),
        onChange: change,
        onCommit: commit,
        onCancel: () => {
          current = committed
          refresh()
          spec.onCancel?.()
        },
      })
      function refresh(initializing = false) {
        const first = read(current[0])
        if (first !== undefined && !initializing) row.setValue(first)
        hint.hidden =
          current.length < 2 ||
          !current.some((target) => {
            const value = read(target)
            return !Object.is(value, first) && JSON.stringify(value) !== JSON.stringify(first)
          })
        feedback(first)
      }
      const initial = readPath(defaults, path) ?? spec.defaultValue
      row.append(hint)
      if (initial !== undefined)
        row.append(
          button({
            label: '重置 ' + spec.label,
            disabled: spec.disabled,
            icon: 'reload',
            iconOnly: true,
            size: 'compact',
            tone: 'quiet',
            onClick: () => {
              row.setValue(initial)
              change(initial)
              commit(initial)
            },
          }),
        )
      row.dataset.key = key
      wrap.append(row, error)
      fields.set(key, {
        wrap,
        row,
        refresh,
        search: [group.label, group.subtitle, key, spec.label, spec.search].join(' ').toLowerCase(),
      })
      refresh(true)
      return wrap
    })
    if (group.collapsible === false) {
      const section = element('div', 'morsPropertySection')
      section.setAttribute('role', 'group')
      section.setAttribute('aria-label', group.label)
      section.append(...children)
      el.append(section)
    } else {
      const section = disclosure({ ...group, children })
      if (group.subtitle) {
        const sub = element('small')
        sub.textContent = group.subtitle
        section.firstElementChild.append(sub)
      }
      el.append(section)
    }
  }
  return Object.assign(el, {
    setTargets,
    destroy() {
      for (const f of fields.values()) f.row.destroy?.()
    },
    getTargets: () => current.slice(),
    setValue(v) {
      setTargets(current.map((t) => ({ ...t, ...v })))
    },
    setFilter(query) {
      for (const f of fields.values()) f.wrap.hidden = !f.search.includes(query.trim().toLowerCase())
      for (const group of el.children) {
        group.hidden = !group.querySelector('.morsPropertyWrap:not([hidden])')
        if (query.trim() && !group.hidden && group.tagName === 'DETAILS') group.open = true
      }
    },
  })
}

export function consolePanel({
  limit = 500,
  levels = ['info', 'warn', 'error'],
  clearLabel = 'Clear',
  label = 'Output',
  host,
  output,
  filters,
  merge,
  search,
  clearButton,
  renderRow,
  onRender,
  empty,
} = {}) {
  const el = host || element('div', 'morsConsole'),
    list = output || element('div', 'morsLog')
  list.setAttribute('role', 'log')
  list.setAttribute('aria-label', label)
  const enabled = new Set(levels),
    messages = [],
    counts = new Map()
  let query = '',
    merged = merge?.getAttribute('aria-pressed') === 'true',
    placeholder
  const controls =
    filters ||
    levels.map((level) => {
      const b = button({ label: level, tone: 'quiet', size: 'compact' })
      b.dataset.level = level
      return b
    })
  function append(record) {
    let line = renderRow?.(record)
    if (!line) {
      line = element('div')
      const tag = element('span')
      tag.textContent = record.level
      line.append(tag, record.message + (record.count > 1 ? ' × ' + record.count : ''))
    }
    line.dataset.level = record.level
    list.append(line)
  }
  function sync() {
    for (const b of controls) {
      b.setAttribute('aria-pressed', enabled.has(b.dataset.level))
      const count = b.querySelector('b')
      if (count) count.textContent = counts.get(b.dataset.level) || 0
    }
    if (!list.childElementCount && empty) {
      placeholder = empty(!!messages.length)
      list.append(placeholder)
    }
    onRender?.(list.lastElementChild)
    if (list.isConnected && list.clientHeight) list.scrollTop = list.scrollHeight
  }
  function paint() {
    list.replaceChildren()
    let last
    for (const record of messages) {
      if (merged && last && last.message === record.message && last.level === record.level) {
        last.count++
        continue
      }
      if (last) append(last)
      last =
        enabled.has(record.level) && record.message.toLowerCase().includes(query) ? { ...record } : null
    }
    if (last) append(last)
    sync()
  }
  function log(message, level = levels[0]) {
    if (!levels.includes(level)) throw new Error('Unknown log level: ' + level)
    const entry = {
      message: String(message),
      level,
      count: 1,
      time: new Date().toTimeString().slice(0, 8),
    }
    messages.push(entry)
    counts.set(level, (counts.get(level) || 0) + 1)
    const over = messages.length > limit
    if (over) {
      const old = messages.shift()
      counts.set(old.level, counts.get(old.level) - 1)
    }
    if (merged || query || enabled.size !== levels.length) {
      paint()
      return
    }
    if (placeholder) {
      placeholder.remove()
      placeholder = null
    }
    if (over) list.firstChild?.remove()
    append(entry)
    sync()
  }
  function clear() {
    messages.length = 0
    counts.clear()
    paint()
  }
  function setFilter(next) {
    query = next.toLowerCase().trim()
    paint()
  }
  for (const b of controls)
    b.addEventListener('click', () => {
      const key = b.dataset.level
      if (enabled.has(key)) enabled.delete(key)
      else enabled.add(key)
      paint()
    })
  search?.addEventListener('input', () => setFilter(search.value))
  merge?.addEventListener('click', () => {
    merged = !merged
    merge.setAttribute('aria-pressed', merged)
    paint()
  })
  if (clearButton) clearButton.addEventListener('click', clear)
  if (!host)
    el.append(
      toolbar(
        [
          ...controls,
          button({
            label: clearLabel,
            icon: 'remove',
            iconOnly: true,
            tone: 'quiet',
            size: 'compact',
            onClick: clear,
          }),
        ],
        { label },
      ),
      list,
    )
  paint()
  return Object.assign(el, { log, clear, setFilter })
}
