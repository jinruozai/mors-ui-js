import { msg } from './locale.js'
import { resizeHandle } from './resize.js'
import { element, layout, bounded } from '../core.js'
import { button } from './controls.js'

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
  return bindToolbar(layout('morsToolbar', children, { label, ...opts }), label)
}
export function bindToolbar(el, label) {
  if (label) el.setAttribute('aria-label', label)
  el.setAttribute('role', 'toolbar')
  el.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || !e.target.matches('button')) return
    navigationTarget(e, [...el.querySelectorAll('button:enabled')])?.focus()
  })
  return el
}
function navigationTarget(e, buttons) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
  const i = buttons.indexOf(e.target)
  if (i < 0) return
  e.preventDefault()
  if (e.key === 'Home') return buttons[0]
  if (e.key === 'End') return buttons.at(-1)
  return buttons[(i + (e.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length]
}
let nextTab = 0
export function tabs({
  items: initial,
  label,
  value,
  onChange,
  size = 'compact',
  closable = false,
  onAdd,
  onClose,
  onReorder,
  onContextMenu,
  disabled = false,
}) {
  const el = element('div', 'morsTabs')
  const strip = layout('segment', [], { label })
  strip.setAttribute('role', 'tablist')
  el.append(strip)
  const items = []
  let active,
    drag,
    addButton,
    destroyed = false
  function focusActive() {
    const target = active?.tab ?? addButton ?? el
    target.focus({ preventScroll: true })
  }
  function activate(entry, notify = false) {
    if (destroyed || entry === active || entry?.item.disabled) return
    if (entry && !entry.loaded) {
      const content = entry.item.content
      entry.node = typeof content === 'function' ? content() : content
      entry.panel.append(entry.node ?? '')
      entry.loaded = true
    }
    if (active) {
      active.node?.cancelEdit?.()
      active.tab.tabIndex = -1
      active.tab.setAttribute('aria-selected', 'false')
      active.panel.hidden = true
    }
    active = entry
    if (active) {
      active.tab.tabIndex = 0
      active.tab.setAttribute('aria-selected', 'true')
      active.panel.hidden = false
    }
    if (notify) onChange?.(active?.item.value)
  }
  function release(entry) {
    if (typeof entry.item.content === 'function') entry.node?.destroy?.()
    entry.tab.remove()
    entry.close?.remove()
    entry.panel.remove()
  }
  function numberTabs() {
    items.forEach(({ tab }, i) => (tab.dataset.tab = i))
  }
  function close(id) {
    const i = items.findIndex((e) => e.item.value === id)
    if (i < 0 || onClose?.(id) === false) return
    const [entry] = items.splice(i, 1)
    numberTabs()
    const restore =
      entry.tab === document.activeElement ||
      entry.close === document.activeElement ||
      entry.panel.contains(document.activeElement)
    if (entry === active) activate(items.slice(i).find(enabled) ?? items.findLast(enabled), true)
    release(entry)
    if (restore) focusActive()
  }
  function move(from, to) {
    if (from === to || !items[from] || !items[to]) return
    const [entry] = items.splice(from, 1)
    items.splice(to, 0, entry)
    numberTabs()
    const focus = document.activeElement === entry.tab
    const before = items[to + 1]?.tab ?? null
    strip.insertBefore(entry.tab, before)
    if (entry.close) strip.insertBefore(entry.close, before)
    if (focus) entry.tab.focus()
    onReorder?.(items.map((e) => e.item.value))
  }
  const enabled = (e) => !e.item.disabled
  function append(item) {
    if (items.some((e) => e.item.value === item.value)) throw new TypeError('Duplicate tab value')
    const tab = button({
      size,
      tone: 'quiet',
      icon: item.icon,
      label: item.label,
      disabled: disabled || item.disabled,
    })
    const panel = element('div', 'morsTabBody')
    const entry = { item, tab, panel }
    tab.dataset.tab = items.length
    tab.id = 'mors-tab-' + ++nextTab
    panel.id = tab.id + '-panel'
    panel.hidden = true
    tab.tabIndex = -1
    panel.tabIndex = 0
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-selected', 'false')
    tab.setAttribute('aria-controls', panel.id)
    panel.setAttribute('role', 'tabpanel')
    panel.setAttribute('aria-labelledby', tab.id)
    tab.onclick = () => activate(entry, true)
    items.push(entry)
    strip.append(tab)
    el.append(panel)
    if (item.closable ?? closable) {
      const x = button({
        size: 'compact',
        iconOnly: true,
        icon: 'close',
        tone: 'quiet',
        label: msg('closeName') + item.label,
        disabled: tab.disabled,
        onClick: () => close(item.value),
      })
      x.classList.add('morsTabClose')
      x.tabIndex = -1
      entry.close = x
      tab.after(x)
    }
    if (onReorder && !tab.disabled) {
      tab.draggable = true
      tab.ondragstart = (e) => {
        drag = entry
        e.dataTransfer.setData('text/plain', item.label)
      }
      tab.ondragover = (e) => {
        if (drag) e.preventDefault()
      }
      tab.ondrop = (e) => {
        if (!drag) return
        e.preventDefault()
        move(items.indexOf(drag), items.indexOf(entry))
        drag = null
      }
      tab.ondragend = () => {
        drag = null
      }
    }
    if (onContextMenu)
      tab.oncontextmenu = (e) => {
        e.preventDefault()
        onContextMenu(item, e)
      }
    return entry
  }
  function add(item) {
    if (destroyed || !item || items.some((e) => e.item.value === item.value)) return
    activate(append(item), true)
  }
  el.tabIndex = -1
  strip.onkeydown = (e) => {
    if (e.defaultPrevented || e.isComposing || !e.target.hasAttribute('data-tab')) return
    if (e.key === 'Delete' && active?.close) {
      e.preventDefault()
      close(active.item.value)
      return
    }
    const next = navigationTarget(
      e,
      items.filter(enabled).map((entry) => entry.tab),
    )
    if (next) {
      next.focus()
      next.click()
    }
  }
  initial.forEach(append)
  if (onAdd) {
    addButton = button({
      size: 'compact',
      icon: 'add',
      label: msg('addTab'),
      iconOnly: true,
      disabled,
      tone: 'quiet',
      onClick: () => {
        add(onAdd())
        focusActive()
      },
    })
    strip.after(addButton)
  }
  activate(items.find((e) => enabled(e) && e.item.value === value) ?? items.find(enabled))
  return Object.assign(el, {
    setValue(next) {
      const entry = items.find((e) => e.item.value === next)
      if (entry) activate(entry)
    },
    getValue: () => active?.item.value,
    move,
    add,
    close,
    cancelEdit() {
      active?.node?.cancelEdit?.()
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      el.cancelEdit()
      for (const entry of items) release(entry)
      items.length = 0
      active = drag = null
      el.replaceChildren()
    },
  })
}
export function split(
  first,
  second,
  { label = msg('resize'), vertical = false, value = 50, min = 12, max = 88, onChange, onCommit } = {},
) {
  const el = element('div', 'morsSplit' + (vertical ? ' vertical' : ''))
  const initial = bounded(value, min, max)
  const grip = resizeHandle({
    label,
    vertical,
    read: () => value,
    limits: () => [min, max],
    scale: () => 100 / Math.max(1, vertical ? el.clientHeight : el.clientWidth),
    change(v) {
      setValue(v)
      onChange?.(value)
    },
    commit: onCommit,
    reset() {
      if (value === initial) return
      setValue(initial)
      onChange?.(value)
      onCommit?.(value)
    },
  })
  el.append(first, grip, second)
  function setValue(v) {
    value = bounded(v, min, max)
    el.style.setProperty('--first', value + '%')
    grip.sync()
  }
  setValue(value)
  return Object.assign(el, {
    setValue,
    getValue: () => value,
    cancelEdit: grip.cancelEdit,
    destroy() {
      grip.destroy()
      el.inert = true
    },
  })
}
export function dialog({ label, content, actions = [], closeLabel = msg('close'), onClose }) {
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

// Only the explicit accept action confirms. Escape and the title bar close cancel.
export function confirmAction({ message, accept, cancel, destructive = false, anchor }) {
  return new Promise((resolve) => {
    const back = button({ label: cancel, tone: 'secondary', onClick: () => el.close() })
    back.autofocus = true
    const proceed = button({
      label: accept,
      tone: destructive ? 'danger' : 'primary',
      onClick: () => el.close('confirm'),
    })
    const el = dialog({
      label: message,
      content: '',
      closeLabel: cancel,
      actions: [back, proceed],
      onClose(value) {
        el.remove()
        resolve(value === 'confirm')
      },
    })
    const host = anchor?.closest('dialog[open],[data-mors-root],[data-mors-theme]')
    ;(host && host !== document.documentElement ? host : document.body).append(el)
    try {
      anchor?.focus({ preventScroll: true })
      el.showModal()
    } catch (error) {
      el.remove()
      throw error
    }
  })
}
