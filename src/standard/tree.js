import { element, icon } from '../core.js'

// Index the data once. Only expanded branches allocate row elements.
export function tree(options = {}) {
  const root = element('div', 'morsTree')
  root.setAttribute('role', 'tree')
  root.setAttribute('aria-label', options.label || 'Tree')
  if (options.size) root.classList.add(options.size)
  const expanded = new Set(options.expanded || [])
  let records = new Map(),
    roots = [],
    visible = [],
    selected = options.value,
    cursor,
    query = '',
    matches,
    folded = new Set()
  const empty = element('div', 'morsEmpty')
  empty.setAttribute('role', 'presentation')
  empty.textContent = options.empty ?? 'No items'
  const rows = new WeakMap()
  function index(items) {
    const map = new Map()
    function visit(item, parent) {
      if (typeof item.id !== 'string' || !item.id || map.has(item.id))
        throw new TypeError('Expected a unique nonempty tree id: ' + item.id)
      const entry = { item, parent, children: [] }
      map.set(item.id, entry)
      entry.children = (item.children || []).map((child) => visit(child, entry))
      return entry
    }
    const top = items.map((item) => visit(item, null))
    records = map
    roots = top
  }
  function filter() {
    matches = null
    folded.clear()
    if (!query) return
    matches = new Set()
    // Parents precede their children in the index. Propagate each hit up once.
    for (const r of [...records.values()].reverse()) {
      if (
        (options.matches?.(r.item, query) ?? r.item.label.toLocaleLowerCase().includes(query)) ||
        matches.has(r)
      ) {
        matches.add(r)
        if (r.parent) matches.add(r.parent)
      }
    }
  }
  function draw(r) {
    const { item } = r
    const node = (r.node = element('div', 'morsTreeNode'))
    node.setAttribute('role', 'treeitem')
    node.setAttribute('aria-label', item.label)
    node.dataset.id = item.id
    node.tabIndex = -1
    rows.set(node, r)
    const line = element('div', 'morsTreeRow')
    const expander = element('span', 'morsTwist')
    expander.setAttribute('aria-hidden', 'true')
    if (r.children.length) expander.append(icon('chevron'))
    const title = element('span', 'morsTreeLabel')
    title.append(options.renderLabel?.(item) ?? item.label)
    const glyph = options.renderIcon?.(item) ?? item.icon
    line.append(expander)
    if (glyph) line.append(typeof glyph === 'string' ? icon(glyph) : glyph)
    line.append(title)
    const action = options.renderAction?.(item)
    if (action) {
      const slot = element('span', 'morsTreeAction')
      slot.append(action)
      line.append(slot)
    }
    if (item.title) line.title = item.title
    node.append(line)
    if (r.children.length) {
      r.group = element('div', 'morsTreeChildren')
      r.group.setAttribute('role', 'group')
      node.append(r.group)
    }
    mark(r)
  }
  function mark(r) {
    if (r?.node && r.item.selectable !== false)
      r.node.setAttribute('aria-selected', String(r.item.id === selected))
  }
  function open(r) {
    return query ? !folded.has(r) : expanded.has(r.item.id)
  }
  function rebuild(preferred = cursor) {
    const hadFocus = root.contains(document.activeElement)
    visible = []
    function walk(entries, parent) {
      let last = null
      for (const r of entries) {
        const show = !matches || matches.has(r)
        if (!show) {
          if (r.node) r.node.hidden = true
          continue
        }
        if (!r.node) {
          draw(r)
          if (last) last.after(r.node)
          else parent.prepend(r.node)
        }
        r.node.hidden = false
        if (last) last.classList.remove('last')
        last = r.node
        visible.push(r)
        if (!r.group) continue
        const hasResults = !matches || r.children.some((c) => matches.has(c))
        const isOpen = hasResults && open(r)
        r.node.setAttribute('aria-expanded', String(isOpen))
        r.group.hidden = !isOpen
        if (isOpen) walk(r.children, r.group)
      }
      last?.classList.add('last')
    }
    walk(roots, root)
    empty.hidden = visible.length > 0
    const target = visible.includes(preferred)
      ? preferred
      : visible.find((r) => r.item.id === selected) || visible[0]
    root.tabIndex = target ? -1 : 0
    focus(target, hadFocus)
  }
  function focus(r, move = true) {
    if (cursor?.node) cursor.node.tabIndex = -1
    cursor = r
    if (r) r.node.tabIndex = 0
    if (move) (r?.node || root).focus({ preventScroll: true })
    if (r && move) scroll(r)
  }
  function scroll(r) {
    if (!root.isConnected) return
    const box = root.getBoundingClientRect(),
      line = r.node.firstElementChild.getBoundingClientRect()
    if (line.top < box.top) root.scrollTop += line.top - box.top - 3
    else if (line.bottom > box.bottom) root.scrollTop += line.bottom - box.bottom + 3
  }
  function changeOpen(r, state) {
    if (!r.group || open(r) === state) return
    if (query) {
      if (state) folded.delete(r)
      else folded.add(r)
    } else if (state) expanded.add(r.item.id)
    else expanded.delete(r.item.id)
    rebuild(r)
    options.onToggle?.(r.item.id, state, r.item)
  }
  function select(id) {
    if (id != null && !records.has(id)) return false
    const old = records.get(selected)
    selected = id
    mark(old)
    mark(records.get(id))
    const r = records.get(id)
    if (r && !root.contains(document.activeElement) && visible.includes(r)) focus(r, false)
    return true
  }
  function reveal(id, { focus: move = false } = {}) {
    const r = records.get(id)
    if (!r || (matches && !matches.has(r))) return false
    if (!visible.includes(r)) {
      for (let p = r.parent; p; p = p.parent) {
        if (query) folded.delete(p)
        else expanded.add(p.item.id)
      }
      rebuild(r)
    }
    if (move) focus(r)
    else scroll(r)
    return true
  }
  function activate(r) {
    if (r.item.selectable !== false) {
      select(r.item.id)
      options.onChange?.(r.item.id, r.item)
    } else changeOpen(r, !open(r))
  }
  root.addEventListener('click', (e) => {
    if (e.target.closest('.morsTreeAction')) return
    const r = rows.get(e.target.closest('[role=treeitem]'))
    if (!r) return
    focus(r)
    if (r.group && e.target.closest('.morsTwist')) changeOpen(r, !open(r))
    else activate(r)
  })
  let prefix = '',
    time = 0
  root.addEventListener('keydown', (e) => {
    if (e.target.closest('.morsTreeAction') || e.altKey || e.ctrlKey || e.metaKey || e.isComposing)
      return
    const r = rows.get(e.target)
    if (!r) return
    const i = visible.indexOf(r)
    let next
    switch (e.key) {
      case 'ArrowUp':
        next = visible[i - 1]
        break
      case 'ArrowDown':
        next = visible[i + 1]
        break
      case 'Home':
        next = visible[0]
        break
      case 'End':
        next = visible.at(-1)
        break
      case 'ArrowRight':
        if (r.group && open(r)) next = r.children.find((c) => !matches || matches.has(c))
        else changeOpen(r, true)
        break
      case 'ArrowLeft':
        if (r.group && open(r)) changeOpen(r, false)
        else next = r.parent
        break
      case 'Enter':
      case ' ':
        activate(r)
        break
      default:
        if (e.key.length !== 1) return
        prefix = (e.timeStamp - time < 600 ? prefix : '') + e.key.toLocaleLowerCase()
        time = e.timeStamp
        next = visible
          .slice(i + 1)
          .concat(visible.slice(0, i + 1))
          .find((n) => n.item.label.toLocaleLowerCase().startsWith(prefix))
    }
    e.preventDefault()
    if (next) focus(next)
  })
  function setItems(items) {
    const prior = cursor?.item.id,
      focused = root.contains(document.activeElement)
    index(items)
    if (selected != null && !records.has(selected)) selected = null
    for (const id of expanded) if (!records.has(id)) expanded.delete(id)
    root.replaceChildren(empty)
    filter()
    rebuild(records.get(prior))
    if (focused) focus(cursor)
  }
  function setFilter(text) {
    const next = text.trim().toLocaleLowerCase()
    if (next === query) return
    query = next
    filter()
    rebuild()
  }
  Object.assign(root, {
    setValue: select,
    getValue: () => selected,
    reveal,
    setItems,
    setFilter,
    getExpanded: () => [...expanded],
    setExpanded(ids) {
      expanded.clear()
      for (const id of ids) expanded.add(id)
      rebuild()
    },
    refresh(id) {
      const r = records.get(id)
      if (!r?.node) return
      const old = r.node,
        wasFocused = old.contains(document.activeElement),
        group = r.group
      draw(r)
      old.replaceWith(r.node)
      if (group) {
        r.group.replaceWith(group)
        r.group = group
      }
      rebuild()
      if (wasFocused) focus(r)
    },
  })
  setItems(options.items || [])
  return root
}
