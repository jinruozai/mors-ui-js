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
  const control = factory({ size: 'compact', boxed: true, ...opt, label })
  let row = control
  if (!control.classList.contains('morsChoice')) {
    row = element('div')
    const title = element('span')
    title.textContent = label
    row.append(title, control)
  }
  row.classList.add('morsProperty')
  if (!control.setValue)
    control.setValue = (value) => {
      control.value = value
    }
  if (kind === 'text' || kind === 'select')
    control.addEventListener('change', () => opt.onCommit?.(control.value, control))
  if (row !== control) row.setValue = (value) => control.setValue(value)
  return row
}

export function inspector({ groups, value = {}, onChange, onCommit }) {
  const el = element('div', 'morsInspector')
  let current = { ...value }
  const fields = new Map()
  for (const group of groups) {
    const children = group.fields.map(({ key, ...spec }) => {
      if (fields.has(key)) throw new TypeError('Duplicate property key: ' + key)
      const row = propertyField({
        ...spec,
        value: current[key] ?? spec.value,
        onChange(next) {
          current[key] = next
          onChange?.(key, next, { ...current })
        },
        onCommit(next) {
          current[key] = next
          onCommit?.(key, next, { ...current })
        },
      })
      fields.set(key, row)
      row.dataset.key = key
      return row
    })
    el.append(disclosure({ label: group.label, open: group.open, children }))
  }
  function setValue(patch) {
    for (const [key, value] of Object.entries(patch)) {
      fields.get(key)?.setValue(value)
      current[key] = value
    }
  }
  function setFilter(text) {
    const query = text.trim().toLocaleLowerCase()
    for (const group of el.children) {
      const [summary, ...rows] = group.children
      for (const row of rows)
        row.hidden = !(
          summary.textContent +
          ' ' +
          row.firstElementChild.textContent +
          ' ' +
          row.dataset.key
        )
          .toLocaleLowerCase()
          .includes(query)
      group.hidden = rows.every((r) => r.hidden)
    }
  }
  return Object.assign(el, { setValue, setFilter })
}

export function consolePanel({
  limit = 500,
  levels = ['info', 'warn', 'error'],
  clearLabel = 'Clear',
  label = 'Output',
} = {}) {
  const el = element('div', 'morsConsole'),
    list = element('div', 'morsLog')
  list.setAttribute('role', 'log')
  list.setAttribute('aria-label', label)
  const enabled = new Set(levels),
    lines = []
  const controls = levels.map((level) =>
    button({
      label: level,
      tone: 'quiet',
      size: 'compact',
      pressed: true,
      onChange: (active) => {
        if (active) enabled.add(level)
        else enabled.delete(level)
        for (const line of lines) line.hidden = !enabled.has(line.dataset.level)
      },
    }),
  )
  function clear() {
    lines.length = 0
    list.replaceChildren()
  }
  function log(message, level = levels[0]) {
    if (!levels.includes(level)) throw new Error('Unknown log level: ' + level)
    const line = element('div'),
      badge = element('span')
    line.dataset.level = level
    badge.textContent = level
    line.hidden = !enabled.has(level)
    line.append(badge, String(message))
    lines.push(line)
    list.append(line)
    if (lines.length > limit) lines.shift().remove()
    list.scrollTop = list.scrollHeight
  }
  controls.push(
    button({
      label: clearLabel,
      icon: 'remove',
      iconOnly: true,
      tone: 'quiet',
      size: 'compact',
      onClick: clear,
    }),
  )
  el.append(toolbar(controls, { label }), list)
  return Object.assign(el, { log, clear })
}
