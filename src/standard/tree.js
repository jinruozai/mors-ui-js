import { msg } from './locale.js'
import { controlEvents, element, icon } from '../core.js'

import { windowed, selection } from './collection.js'
let virtualTreeId = 0
// Index the data once. Only expanded branches allocate row elements.
export function tree(options = {}) {
  const uid = 'mors-tree-' + ++virtualTreeId + '-'
  const root = element('div', 'morsTree')
  const events = controlEvents(root)
  root.setAttribute('role', 'tree')
  root.setAttribute('aria-label', options.label || msg('tree'))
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
  empty.textContent = options.empty ?? msg('empty')
  const rows = new WeakMap()
  const model = selection(options.multi)
  model.set(options.selected ?? (selected != null ? [selected] : []))
  selected = model.get().at(-1)
  if (options.multi) root.setAttribute('aria-multiselectable', 'true')
  root.dataset.lines = options.relationshipLines ?? 'all'
  const pending = new Map()
  const height = options.rowHeight ?? ({ compact: 27, large: 40 }[options.size] || 32)
  if (options.height) root.style.height = options.height + 'px'
  const win = options.virtual
    ? windowed(root, height, virtualRow, 4, (node) => {
        const entry = rows.get(node)
        if (cursor === entry) root.removeAttribute('aria-activedescendant')
        entry.node = null
      })
    : null
  if (win) {
    root.style.setProperty('--unit', height + 'px')
    root.classList.add('morsVirtualTree')
    root.tabIndex = 0
  }
  function branch(r) {
    return r.children.length || r.lazy
  }
  function virtualRow(r, index) {
    draw(r)
    const el = r.node
    el.id = uid + index
    if (r === cursor) root.setAttribute('aria-activedescendant', el.id)
    el.style.marginLeft = 'calc(var(--indent) * ' + r.depth + ')'
    el.setAttribute('aria-level', r.depth + 1)
    el.classList.toggle('last', !!r.last)
    if (r.parent) el.classList.add('nested')
    if (branch(r)) el.setAttribute('aria-expanded', r.open)
    el.tabIndex = -1
    el.classList.toggle('cursor', r === cursor)
    for (let p = r.parent; p?.parent; p = p.parent) {
      if (p.last) continue
      const guide = element('i', 'morsGuideStem')
      guide.style.left = 'calc(var(--twist-width) / 2 - var(--indent) * ' + (r.depth - p.depth + 1) + ')'
      el.append(guide)
    }
    return el
  }
  function request(r) {
    if (events.signal.aborted || !r.lazy || pending.has(r) || r.error) return
    const controller = new AbortController()
    pending.set(r, controller)
    r.node?.setAttribute('aria-busy', 'true')
    Promise.resolve()
      .then(() => !controller.signal.aborted && options.loadChildren(r.item, controller.signal))
      .then((items) => {
        if (controller.signal.aborted) return
        const additions = new Map()
        const children = indexBranch(items, r, additions, true)
        for (const [key, entry] of additions) records.set(key, entry)
        r.children = children
        r.lazy = false
        if (!children.length) {
          r.group?.remove()
          r.group = null
          r.node?.removeAttribute('aria-expanded')
          r.node?.querySelector('.morsTwist')?.replaceChildren()
        }
        filter()
        rebuild()
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        r.error = true
        r.node?.setAttribute('aria-invalid', 'true')
        options.onLoadError?.(error, r.item)
      })
      .finally(() => {
        pending.delete(r)
        r.node?.removeAttribute('aria-busy')
      })
  }
  function abortLoads() {
    for (const c of pending.values()) c.abort()
    pending.clear()
  }
  function indexBranch(items, parent, map, adding = false) {
    return items.map((item) => {
      if (
        typeof item.id !== 'string' ||
        !item.id ||
        map.has(item.id) ||
        (adding && records.has(item.id))
      )
        throw new TypeError('Expected a unique nonempty tree id: ' + item.id)
      const entry = {
        item,
        parent,
        depth: parent ? parent.depth + 1 : 0,
        children: [],
        lazy: !!(options.loadChildren && item.hasChildren && !item.children),
      }
      map.set(item.id, entry)
      entry.children = indexBranch(item.children || [], entry, map, adding)
      return entry
    })
  }
  function index(items) {
    const map = new Map()
    const next = indexBranch(items, null, map)
    abortLoads()
    records = map
    roots = next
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
    node.dataset.id = item.id
    node.tabIndex = -1
    rows.set(node, r)
    if (options.onDrop && item.selectable !== false) node.draggable = true
    if (pending.has(r)) node.setAttribute('aria-busy', 'true')
    const line = element('div', 'morsTreeRow')
    const expander = element('span', 'morsTwist')
    expander.setAttribute('aria-hidden', 'true')
    if (branch(r)) expander.append(icon('chevron'))
    const title = element('span', 'morsTreeLabel')
    title.append(options.renderLabel?.(item) ?? item.label)
    const glyph = options.renderIcon?.(item) ?? item.icon
    line.append(expander)
    if (glyph) line.append(typeof glyph === 'string' ? icon(glyph) : glyph)
    line.append(title)
    const action = options.renderAction?.(item)
    if (action || options.renderLabel || (options.renderIcon && typeof glyph !== 'string'))
      node.setAttribute('aria-label', item.label)
    if (action) {
      const slot = element('span', 'morsTreeAction')
      slot.append(action)
      line.append(slot)
    }
    if (item.title) line.title = item.title
    node.append(line)
    if (branch(r) && !win) {
      r.group = element('div', 'morsTreeChildren')
      r.group.setAttribute('role', 'group')
      node.append(r.group)
    }
    mark(r)
  }
  function mark(r) {
    if (!r?.node) return
    if (r.item.selectable !== false) r.node.setAttribute('aria-selected', String(model.has(r.item.id)))
    if (root.dataset.lines === 'selected')
      r.node.classList.toggle('guided', guided.has(r) || model.has(r.parent?.item.id))
  }
  const guided = new Set()
  function guides() {
    if (root.dataset.lines !== 'selected') return
    guided.clear()
    for (const id of model.get())
      for (let r = records.get(id); r && !guided.has(r); r = r.parent) guided.add(r)
    if (win) win.mounted.forEach((node) => mark(rows.get(node)))
    else for (const r of visible) mark(r)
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
        if (win) {
          if (last) last.last = false
          r.last = true
          last = r
          r.index = visible.length
          visible.push(r)
          r.open = (!matches || r.children.some((c) => matches.has(c))) && open(r)
          if (r.open && branch(r)) {
            request(r)
            walk(r.children, null)
          }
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
        if (isOpen) {
          request(r)
          walk(r.children, r.group)
        }
      }
      if (!win) last?.classList.add('last')
    }
    walk(roots, root)
    guides()
    if (win) win.set(visible)
    empty.hidden = visible.length > 0
    const target = visible.includes(preferred)
      ? preferred
      : visible.find((r) => r.item.id === selected) || visible[0]
    root.tabIndex = win || !target ? 0 : -1
    focus(target, hadFocus)
  }
  function focus(r, move = true) {
    if (win) {
      cursor?.node?.classList.remove('cursor')
      cursor = r
      if (move) {
        win.reveal(r?.index ?? -1)
        root.focus({ preventScroll: true })
      }
      r?.node?.classList.add('cursor')
      if (r?.node) root.setAttribute('aria-activedescendant', r.node.id)
      else root.removeAttribute('aria-activedescendant')
      return
    }
    if (cursor?.node) cursor.node.tabIndex = -1
    cursor = r
    if (r) r.node.tabIndex = 0
    if (move) (r?.node || root).focus({ preventScroll: true })
    if (r && move) scroll(r)
  }
  function scroll(r) {
    if (win) {
      win.reveal(r?.index ?? -1)
      return
    }
    if (!root.isConnected) return
    const box = root.getBoundingClientRect(),
      line = r.node.firstElementChild.getBoundingClientRect()
    if (line.top < box.top) root.scrollTop += line.top - box.top - 3
    else if (line.bottom > box.bottom) root.scrollTop += line.bottom - box.bottom + 3
  }
  function changeOpen(r, state) {
    if (!branch(r) || open(r) === state) return
    if (state) {
      r.error = false
      r.node?.removeAttribute('aria-invalid')
    }
    if (query) {
      if (state) folded.delete(r)
      else folded.add(r)
    } else if (state) expanded.add(r.item.id)
    else expanded.delete(r.item.id)
    rebuild(r)
    options.onToggle?.(r.item.id, state, r.item)
  }
  function changeSelection(ids, event) {
    if (ids.some((id) => !records.has(id))) return false
    const old = model.get()
    if (event)
      model.choose(
        ids[0],
        event,
        event.shiftKey ? visible.filter((r) => r.item.selectable !== false).map((r) => r.item.id) : [],
      )
    else model.set(ids)
    selected = model.get().at(-1) ?? null
    for (const id of new Set([...old, ...model.get()])) mark(records.get(id))
    guides()
    const r = records.get(selected)
    if (
      r &&
      !root.contains(document.activeElement) &&
      (win ? visible[r.index] === r : visible.includes(r))
    )
      focus(r, false)
    if (event) options.onSelectionChange?.(model.get())
    return true
  }
  function select(id) {
    return changeSelection(id == null ? [] : [id])
  }
  function reveal(id, { focus: move = false } = {}) {
    const r = records.get(id)
    if (!r || (matches && !matches.has(r))) return false
    if (win ? visible[r.index] !== r : !visible.includes(r)) {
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
  function activate(r, event) {
    if (r.item.selectable !== false) {
      changeSelection([r.item.id], event)
      options.onChange?.(r.item.id, r.item)
    } else changeOpen(r, !open(r))
  }
  events.on(root, 'click', (e) => {
    if (e.target.closest('.morsTreeAction')) return
    const r = rows.get(e.target.closest('[role=treeitem]'))
    if (!r) return
    focus(r)
    if (branch(r) && e.target.closest('.morsTwist')) changeOpen(r, !open(r))
    else activate(r, e)
  })
  let prefix = '',
    time = 0
  events.on(root, 'keydown', (e) => {
    if (e.target.closest('.morsTreeAction') || e.altKey || e.ctrlKey || e.metaKey || e.isComposing)
      return
    const r = win && e.target === root ? cursor : rows.get(e.target)
    if (!r) return
    const i = win ? r.index : visible.indexOf(r)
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
        if (branch(r) && open(r)) next = r.children.find((c) => !matches || matches.has(c))
        else changeOpen(r, true)
        break
      case 'ArrowLeft':
        if (branch(r) && open(r)) changeOpen(r, false)
        else next = r.parent
        break
      case 'Enter':
      case ' ':
        activate(r, e)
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
    if (next) {
      focus(next)
      if (options.multi && e.shiftKey && next.item.selectable !== false) activate(next, e)
    }
  })
  function setItems(items) {
    const prior = cursor?.item.id,
      focused = root.contains(document.activeElement)
    index(items)
    model.set(model.get().filter((id) => records.has(id)))
    selected = model.get().at(-1) ?? null
    for (const id of expanded) if (!records.has(id)) expanded.delete(id)
    if (!win) root.replaceChildren(empty)
    else root.append(empty)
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
    setSelection: (ids) => changeSelection(ids),
    getSelection: model.get,
    destroy() {
      events.destroy()
      abortLoads()
      win?.destroy()
    },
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
      if (win) {
        rebuild()
        return
      }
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
  if (options.onDrop) {
    let source, over
    function clear() {
      if (over) delete over.dataset.drop
      over = null
    }
    events.on(root, 'dragstart', (e) => {
      source = rows.get(e.target.closest('[role=treeitem]'))
      if (!source || source.item.selectable === false) {
        e.preventDefault()
        return
      }
      e.dataTransfer.setData('text/plain', source.item.id)
      e.dataTransfer.effectAllowed = 'move'
    })
    function destination(e) {
      const line = e.target.closest('.morsTreeRow')
      const r = rows.get(line?.parentElement)
      if (!source || !r) return
      for (let p = r; p; p = p.parent) if (p === source) return
      const box = line.getBoundingClientRect(),
        fraction = (e.clientY - box.top) / box.height
      const pos = fraction < 0.25 ? 'before' : fraction > 0.75 ? 'after' : 'inside'
      if (options.canDrop?.(r.item, pos, source.item) === false) return
      e.preventDefault()
      over = line
      line.dataset.drop = pos
      return [r.item, pos, source.item]
    }
    events.on(root, 'dragover', (e) => {
      clear()
      destination(e)
    })
    events.on(root, 'dragleave', clear)
    events.on(root, 'drop', (e) => {
      const args = destination(e)
      clear()
      source = null
      if (args) options.onDrop(...args)
    })
    events.on(root, 'dragend', () => {
      clear()
      source = null
    })
  }
  setItems(options.items || [])
  return root
}
