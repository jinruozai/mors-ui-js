import { msg } from '../standard/locale.js'
import { element, icon } from '../core.js'
import { button, tree, toolbar } from '../standard/index.js'

// These adapters deliberately do not own project data or access the file system.
export function fileTree(opt) {
  return tree({
    size: 'compact',
    label: msg('files'),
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
    label: msg('scene'),
    renderIcon: (item) => item.icon ?? (item.children ? 'layers' : 'cube'),
    renderAction(item) {
      if (item.selectable === false || item.hideAction) return null
      const action = button({
        size: 'compact',
        tone: 'quiet',
        iconOnly: true,
        label: item.label,
        onClick: () => {
          if (el.inert) return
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
    const text =
      opt.visibilityLabel?.(label, shown) ?? (shown ? msg('hideName') : msg('showName')) + label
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

export function consolePanel({
  limit = 500,
  levels = ['info', 'warn', 'error'],
  clearLabel = msg('clear'),
  label = msg('output'),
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
