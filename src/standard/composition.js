import { resizeHandle } from './resize.js'
import { element, layout, bounded } from '../core.js'
import { button, segment, slider } from './controls.js'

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
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key) || !e.target.matches('button'))
      return
    const buttons = [...el.querySelectorAll('button:enabled')],
      i = buttons.indexOf(e.target)
    if (!buttons.length) return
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
export function tabs({
  items: initial,
  label,
  value = initial[0]?.value,
  onChange,
  size,
  closable = false,
  onAdd,
  onClose,
  onReorder,
  onContextMenu,
}) {
  const el = element('div', 'morsTabs'),
    body = element('div', 'morsTabBody'),
    cache = new Map()
  let items = initial.slice(),
    strip,
    drag
  function setValue(next) {
    const item = items.find((t) => t.value === next)
    if (!item) return
    value = next
    if (!cache.has(value))
      cache.set(value, typeof item.content === 'function' ? item.content() : item.content)
    body.replaceChildren(cache.get(value) ?? '')
    strip
      .querySelectorAll('[data-tab]')
      .forEach((b, i) => b.setAttribute('aria-pressed', items[i].value === value))
  }
  function change(next) {
    setValue(next)
    onChange?.(value)
  }
  function close(id) {
    const i = items.findIndex((t) => t.value === id)
    if (i < 0 || onClose?.(id) === false) return
    items.splice(i, 1)
    cache.delete(id)
    const current = id === value
    if (current) value = items[Math.min(i, items.length - 1)]?.value
    paint()
    if (current) {
      onChange?.(value)
      strip.querySelector('[data-tab][aria-pressed=true]')?.focus({ preventScroll: true })
    }
  }
  function move(from, to) {
    if (from === to || !items[from] || !items[to]) return
    items.splice(to, 0, items.splice(from, 1)[0])
    paint()
    onReorder?.(items.map((t) => t.value))
  }
  function add(item) {
    if (!item || items.some((t) => t.value === item.value)) return
    items.push(item)
    value = item.value
    paint()
    onChange?.(value)
  }
  function paint() {
    strip = segment({ label, size, options: items, value, onChange: change })
    Array.from(strip.children).forEach((b, i) => {
      const item = items[i]
      b.dataset.tab = i
      if (item.closable ?? closable) {
        const x = button({
          size: 'compact',
          iconOnly: true,
          icon: 'close',
          tone: 'quiet',
          label: '关闭 ' + item.label,
          onClick: () => close(item.value),
        })
        x.classList.add('morsTabClose')
        b.after(x)
        b.onkeydown = (e) => {
          if (e.key === 'Delete') close(item.value)
        }
      }
      if (onReorder) {
        b.draggable = true
        b.ondragstart = (e) => {
          drag = i
          e.dataTransfer.setData('text/plain', item.label)
        }
        b.ondragover = (e) => {
          if (drag != null) e.preventDefault()
        }
        b.ondrop = (e) => {
          e.preventDefault()
          move(drag, i)
          drag = null
        }
        b.ondragend = () => {
          drag = null
        }
      }
      if (onContextMenu)
        b.oncontextmenu = (e) => {
          e.preventDefault()
          onContextMenu(item, e)
        }
    })
    if (onAdd)
      strip.append(
        button({
          size: 'compact',
          icon: 'add',
          label: '添加标签',
          iconOnly: true,
          tone: 'quiet',
          onClick: () => add(onAdd()),
        }),
      )
    el.replaceChildren(strip, body)
    if (items.length) setValue(value)
    else body.replaceChildren()
  }
  paint()
  return Object.assign(el, { setValue, getValue: () => value, move, add, close })
}
export function split(
  first,
  second,
  { label = 'Resize', vertical = false, value = 50, min = 12, max = 88, onChange, onCommit } = {},
) {
  const el = element('div', 'morsSplit' + (vertical ? ' vertical' : ''))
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
    destroy: grip.cancelEdit,
  })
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

// Only the explicit accept action confirms. Escape and the title bar close cancel.
export function confirmAction({ message, accept, cancel, destructive = false }) {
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
    document.body.append(el)
    try {
      el.showModal()
    } catch (error) {
      el.remove()
      throw error
    }
  })
}

export function colorInput(opt = {}) {
  const { label = 'Color', alpha = false, valueKind = 'hex', valueScale = 255, disabled = false } = opt
  const el = element('div', 'morsColor'),
    picker = element('input'),
    out = element('output')
  picker.type = 'color'
  picker.disabled = disabled
  picker.setAttribute('aria-label', label)
  let opacity = 255
  const byte = (n) => bounded(Math.round(n), 0, 255).toString(16).padStart(2, '0')
  function hex() {
    return picker.value + (alpha ? byte(opacity) : '')
  }
  function read() {
    const value = hex().slice(1)
    if (valueKind === 'vector')
      return value.match(/../g).map((x) => (parseInt(x, 16) * valueScale) / 255)
    if (valueKind === 'argb') return parseInt((alpha ? value.slice(6) : 'ff') + value.slice(0, 6), 16)
    return '#' + value
  }
  function change() {
    out.textContent = hex().toUpperCase()
    opt.onChange?.(read(), picker)
  }
  function commit() {
    opt.onCommit?.(read(), picker)
  }
  const fade = alpha
    ? slider({
        label: '透明度',
        size: 'compact',
        disabled,
        min: 0,
        max: 255,
        value: 255,
        unit: '',
        onChange: (v) => {
          opacity = v
          change()
        },
        onCommit: commit,
        onCancel: opt.onCancel,
      })
    : null
  function setValue(v) {
    if (Array.isArray(v)) v = '#' + v.map((n) => byte((n * 255) / valueScale)).join('')
    if (typeof v === 'number') {
      const argb = (v >>> 0).toString(16).padStart(8, '0')
      v = '#' + argb.slice(2) + argb.slice(0, 2)
    }
    if (!/^#[\da-f]{6}([\da-f]{2})?$/i.test(v)) return
    picker.value = v.slice(0, 7)
    opacity = v.length === 9 ? parseInt(v.slice(7), 16) : 255
    fade?.setValue(opacity)
    out.textContent = hex().toUpperCase()
  }
  picker.oninput = change
  picker.onchange = commit
  el.append(picker, out)
  if (fade) el.append(fade)
  if (opt.favorites) {
    const saved = opt.favorites.slice(),
      bar = layout('morsSwatches', [], { gap: 5, wrap: true })
    function paint() {
      bar.replaceChildren(
        ...saved.map((color) => {
          const b = button({
            size: 'compact',
            label: color,
            title: color,
            disabled,
            iconOnly: true,
            onClick: () => {
              setValue(color)
              change()
              commit()
            },
          })
          b.style.backgroundColor = color
          return b
        }),
      )
    }
    el.append(
      button({
        size: 'compact',
        tone: 'quiet',
        icon: 'star',
        iconOnly: true,
        disabled,
        label: '收藏颜色',
        onClick: () => {
          const i = saved.indexOf(hex())
          if (i === -1) saved.push(hex())
          else saved.splice(i, 1)
          paint()
          opt.onFavoritesChange?.(saved.slice())
        },
      }),
      bar,
    )
    paint()
  }
  setValue(opt.value ?? '#b5a7ff')
  return Object.assign(el, {
    setValue,
    getValue: read,
    cancelEdit: () => fade?.cancelEdit(),
    destroy: () => fade?.destroy(),
  })
}
