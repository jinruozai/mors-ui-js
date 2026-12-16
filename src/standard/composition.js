import { element, layout, dragSession, bounded } from '../core.js'
import { button, segment } from './controls.js'

export function disclosure({ label, children = [], open = true, onChange }) {
  const el = element('details', 'morsDisclosure'),
    summary = element('summary')
  summary.textContent = label
  el.open = open
  el.append(summary, ...children)
  if (onChange) el.addEventListener('toggle', () => onChange(el.open))
  return el
}
export function toolbar(children, { label, ...opts } = {}) {
  const el = layout('morsToolbar', children, { label, ...opts })
  el.setAttribute('role', 'toolbar')
  el.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || !e.target.matches('button'))
      return
    const buttons = [...el.querySelectorAll('button:enabled')],
      i = buttons.indexOf(e.target)
    e.preventDefault()
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? buttons.length - 1
          : (i + (e.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  })
  return el
}
export function tabs({ items, label, value = items[0]?.value, onChange, size }) {
  const el = element('div', 'morsTabs')
  const body = element('div', 'morsTabBody')
  const strip = segment({
    label,
    size,
    options: items,
    onChange: (key) => {
      setValue(key)
      onChange?.(key)
    },
  })
  const cache = new Map()
  function setValue(next) {
    const item = items.find((entry) => entry.value === next)
    if (!item) return
    value = next
    if (!cache.has(next))
      cache.set(next, typeof item.content === 'function' ? item.content() : item.content)
    body.replaceChildren(cache.get(next))
    items.forEach((tab, i) => strip.children[i].setAttribute('aria-pressed', tab.value === value))
  }
  el.append(strip, body)
  setValue(value)
  return Object.assign(el, { setValue, getValue: () => value })
}
export function split(
  first,
  second,
  { label = 'Resize', vertical = false, value = 50, min = 12, max = 88, onChange, onCommit } = {},
) {
  const el = element('div', 'morsSplit' + (vertical ? ' vertical' : ''))
  const grip = element('div', 'morsGrip')
  grip.setAttribute('role', 'separator')
  grip.tabIndex = 0
  for (const [key, text] of Object.entries({
    label,
    orientation: vertical ? 'horizontal' : 'vertical',
    valuemin: min,
    valuemax: max,
  }))
    grip.setAttribute('aria-' + key, text)
  el.append(first, grip, second)
  function setValue(v) {
    value = bounded(v, min, max)
    el.style.setProperty('--first', value + '%')
    grip.setAttribute('aria-valuenow', Math.round(value))
  }
  function change(v) {
    setValue(v)
    onChange?.(value)
  }
  grip.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return
    e.preventDefault()
    const from = value,
      length = vertical ? el.clientHeight : el.clientWidth
    dragSession(grip, e, {
      axis: 'xy',
      threshold: 1,
      move: (event) =>
        change(
          from + (100 * (vertical ? event.clientY - e.clientY : event.clientX - e.clientX)) / length,
        ),
      cancel: () => change(from),
      end: () => onCommit?.(value),
    })
  })
  grip.addEventListener('keydown', (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (!d) return
    e.preventDefault()
    change(value + d * (e.shiftKey ? 10 : 1))
    onCommit?.(value)
  })
  setValue(value)
  return Object.assign(el, { setValue, getValue: () => value })
}
export function dialog({ label, content, actions = [], closeLabel = 'Close', onClose }) {
  const el = element('dialog', 'morsDialog')
  el.setAttribute('aria-label', label)
  const title = element('strong')
  title.textContent = label
  const close = button({
    label: closeLabel,
    icon: 'close',
    iconOnly: true,
    tone: 'quiet',
    size: 'compact',
    onClick: () => el.close(),
  })
  el.append(layout('morsDialogHead', [title, close]), content)
  if (actions.length) el.append(layout('morsDialogFoot', actions))
  el.addEventListener('close', () => onClose?.(el.returnValue))
  return el
}
export function colorInput({
  label = 'Color',
  value = '#b5a7ff',
  onChange,
  onCommit,
  disabled = false,
} = {}) {
  const el = element('label', 'morsColor'),
    picker = element('input'),
    out = element('output')
  picker.type = 'color'
  picker.disabled = disabled
  picker.setAttribute('aria-label', label)
  function setValue(v) {
    picker.value = v
    out.textContent = picker.value.toUpperCase()
  }
  picker.addEventListener('input', () => {
    setValue(picker.value)
    onChange?.(picker.value, picker)
  })
  picker.addEventListener('change', () => onCommit?.(picker.value, picker))
  el.append(picker, out)
  setValue(value)
  return Object.assign(el, { setValue })
}
