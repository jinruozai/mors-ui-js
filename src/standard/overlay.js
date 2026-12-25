import { msg } from './locale.js'
import { controlEvents, element, icon } from '../core.js'
import { button, input } from './controls.js'
import { dialog } from './composition.js'
import { banner, kbd } from './display.js'

import { popover } from './popover.js'
export { popover }

let tips = 0
export function tooltip(anchor, { text, delay = 320, side = 'top' }) {
  const scope = new AbortController(),
    id = 'mors-tip-' + ++tips
  let surface, timer
  const hide = () => {
    clearTimeout(timer)
    surface?.close(false)
  }
  function show() {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (surface || !anchor.isConnected) return
      const prev = anchor.getAttribute('aria-describedby')
      surface = popover({
        anchor,
        role: 'tooltip',
        content: text,
        side,
        align: 'center',
        onClose() {
          surface = null
          if (prev) anchor.setAttribute('aria-describedby', prev)
          else anchor.removeAttribute('aria-describedby')
        },
      })
      surface.id = id
      anchor.setAttribute('aria-describedby', [prev, id].filter(Boolean).join(' '))
    }, delay)
  }
  for (const event of ['pointerenter', 'focus', 'pointerleave', 'blur', 'pointerdown'])
    anchor.addEventListener(event, ['pointerenter', 'focus'].includes(event) ? show : hide, {
      signal: scope.signal,
    })
  return () => {
    hide()
    scope.abort()
  }
}

export function menu({
  items,
  onSelect,
  search = false,
  placeholder = msg('search'),
  empty = msg('noMatches'),
  ...opt
}) {
  const body = element('div', 'morsMenu'),
    list = element('div')
  const field = search
    ? input({ label: placeholder, placeholder, type: 'search', size: 'compact' })
    : null
  if (field) body.append(field)
  body.append(list)
  let active = -1,
    buttons = []
  function highlight(next, focus) {
    if (!buttons.length) return
    buttons[active]?.classList.remove('current')
    active = (next + buttons.length) % buttons.length
    const b = buttons[active]
    b.classList.add('current')
    if (focus) b.focus({ preventScroll: true })
    b.scrollIntoView({ block: 'nearest' })
  }
  function paint() {
    active = -1
    buttons = []
    let checked = 0
    const query = field?.value.trim().toLowerCase() || ''
    list.replaceChildren()
    for (const item of items) {
      if (!(item.label + ' ' + (item.keywords || '')).toLowerCase().includes(query)) continue
      const b = button({
        tone: 'quiet',
        size: 'compact',
        label: item.label,
        disabled: item.disabled,
        icon: item.icon,
        onClick: () => {
          if (!box.isConnected) return
          box.close()
          item.onClick?.(item)
          onSelect?.(item)
        },
      })
      b.setAttribute('role', 'menuitem')
      b.tabIndex = -1
      if (item.shortcut) b.append(kbd(item.shortcut))
      if (item.checked) b.append(icon('check'))
      if (!b.disabled) {
        const pos = buttons.push(b) - 1
        if (item.checked) checked = pos
        b.addEventListener('pointerenter', () => highlight(pos, false))
        b.addEventListener('focus', () => {
          if (active !== pos) highlight(pos, false)
        })
      }
      list.append(b)
    }
    if (!list.childElementCount) list.textContent = empty
    highlight(checked, !field)
  }
  const box = popover({ ...opt, content: body, role: search ? 'dialog' : 'menu' })
  if (field) {
    field.addEventListener('input', paint)
    field.focus()
  }
  box.addEventListener('keydown', (e) => {
    if (e.isComposing) return
    const i = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: buttons.length - 1 }[e.key]
    if (field && ['Home', 'End'].includes(e.key)) return
    if (i !== undefined) {
      e.preventDefault()
      highlight(i, !field)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      ;(buttons.includes(e.target) ? e.target : buttons[active])?.click()
    } else if (e.key === 'Tab') box.close()
  })
  paint()
  return box
}
export function contextMenu(anchor, options) {
  let current
  function open(e) {
    e.preventDefault()
    current?.close(false)
    const opt = typeof options === 'function' ? options(e) : options
    if (opt)
      current = menu({
        ...opt,
        anchor,
        point: e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : undefined,
      })
  }
  anchor.addEventListener('contextmenu', open)
  return () => {
    anchor.removeEventListener('contextmenu', open)
    current?.close(false)
  }
}
export const quickPick = (opt) => menu({ ...opt, search: true })
export function menuButton({ items, onSelect, search, align, ...opt }) {
  const b = button({ ...opt, onClick: undefined })
  const events = controlEvents(b)
  let current
  events.on(b, 'click', () => {
    if (b.disabled || !b.isConnected) return
    if (current) {
      current.close()
      return
    }
    const entries = typeof items === 'function' ? items() : items
    if (events.signal.aborted) return
    current = menu({
      anchor: b,
      label: opt.label,
      items: entries,
      search,
      onSelect,
      align,
      onClose: () => {
        current = null
        b.setAttribute('aria-expanded', 'false')
      },
    })
    if (current.isConnected) b.setAttribute('aria-expanded', 'true')
    else current = null
  })
  b.setAttribute('aria-haspopup', search ? 'dialog' : 'menu')
  b.setAttribute('aria-expanded', 'false')
  events.on(b, 'keydown', (e) => {
    if (e.key === 'ArrowDown' && !current) {
      e.preventDefault()
      b.click()
    }
  })
  return Object.assign(b, {
    cancelEdit: () => current?.close(false),
    destroy() {
      events.destroy()
      b.disabled = true
      b.cancelEdit()
    },
  })
}
export function choiceMenu(opt) {
  let value = opt.value,
    items = opt.options
  const b = menuButton({
    ...opt,
    items: () => items.map((item) => ({ ...item, checked: item.value === value })),
    onSelect: (item) => {
      setValue(item.value)
      opt.onChange?.(item.value, b)
      opt.onCommit?.(item.value, b)
    },
  })
  b.classList.add('morsChoiceMenu')
  function setValue(v) {
    b.cancelEdit()
    const current = items.find((item) => item.value === v)
    value = current?.value
    b.replaceChildren()
    if (current?.icon) b.append(icon(current.icon))
    const text = current?.label ?? opt.placeholder ?? msg('choose')
    b.append(text, icon('down'))
    if (opt.label) b.setAttribute('aria-description', text)
  }
  setValue(value)
  return Object.assign(b, {
    getValue: () => value,
    setValue,
    setOptions(next) {
      items = next
      setValue(value)
    },
  })
}
export function drawer({ side = 'right', ...opt }) {
  const el = dialog(opt)
  el.classList.add('morsDrawer')
  el.dataset.side = side
  el.addEventListener('click', (e) => {
    if (e.target === el) {
      const r = el.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right) el.close()
    }
  })
  return el
}
export function toast(
  message,
  {
    duration = 2400,
    tone = 'info',
    parent = document.querySelector('dialog[open]') || document.body,
  } = {},
) {
  let stack = parent.querySelector(':scope > .morsToasts')
  if (!stack) {
    stack = element('div', 'morsToasts')
    parent.append(stack)
  }
  if (stack.childElementCount >= 4) stack.firstChild.close()
  const el = banner({ content: message, tone, onClose: close })
  stack.append(el)
  const timer = duration ? setTimeout(close, duration) : null
  function close() {
    clearTimeout(timer)
    el.remove()
    if (!stack.childElementCount) stack.remove()
  }
  return Object.assign(el, { close })
}
