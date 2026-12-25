import { curveEditor } from './curve.js'
import { msg } from '../standard/locale.js'
import { readPath, patch, resolve, sameValue } from './selection-edit.js'
import { resourceField, filePathInput, codeInput } from './workspace.js'
import { curveInput, gradientInput, anchorPicker } from './fields.js'
import { arrayInput, dictInput, structInput, enumInput, pathInput } from '../standard/forms.js'
import { element } from '../core.js'
import {
  button,
  numberInput,
  vectorInput,
  toggle,
  slider,
  input,
  select,
  colorInput,
  disclosure,
} from '../standard/index.js'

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
  curveEditor,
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
  const control = factory(settings)
  let row = control
  if (!control.classList.contains('morsChoice')) {
    row = element('div')
    const title = element('span')
    title.textContent = label
    row.append(title, control)
  }
  row.classList.add('morsProperty')
  if (['array', 'dict', 'struct', 'code', 'curve', 'curveEditor', 'gradient'].includes(kind))
    row.classList.add('wideProperty')
  if (typeof control.setValue !== 'function')
    throw new TypeError('Property control requires setValue: ' + label)
  if (row !== control && control.setMixed) row.setMixed = (flags) => control.setMixed(flags)
  if (row !== control && control.cancelEdit) row.cancelEdit = () => control.cancelEdit()
  if (row !== control && control.destroy) row.destroy = () => control.destroy()
  if (row !== control) row.setValue = (value) => control.setValue(value)
  return row
}

export const inspector = propertyForm

export function propertyForm({
  groups,
  value = {},
  targets,
  defaults = {},
  onChange,
  onCommit,
  onMutation,
  onError,
}) {
  const el = element('div', 'morsInspector'),
    fields = new Map()
  let current = targets?.slice() ?? [value],
    committed = current
  let destroyed = false,
    selection = targets != null,
    revision = 0,
    filter = ''
  const expansion = new Map()
  const conditional = groups.some((g) => g.fields.some((f) => f.visibleWhen))
  function applyVisibility() {
    for (const f of fields.values()) {
      const hidden =
        !f.row || !f.search.includes(filter) || (f.visibleWhen && !committed.every(f.visibleWhen))
      if (hidden && !f.wrap.hidden) f.row?.cancelEdit?.()
      f.wrap.hidden = !!hidden
    }
    for (const group of el.children) {
      group.hidden = !group.querySelector('.morsPropertyWrap:not([hidden])')
      if (group.tagName !== 'DETAILS') continue
      if (filter) {
        if (!expansion.has(group)) expansion.set(group, group.open)
        if (!group.hidden) group.open = true
      } else if (expansion.has(group)) {
        group.open = expansion.get(group)
        expansion.delete(group)
      }
    }
  }
  el.inert = !current.length
  function cancelEdit() {
    for (const f of fields.values()) f.row?.cancelEdit?.()
  }
  function setTargets(next) {
    if (destroyed) return
    cancelEdit()
    selection = true
    revision++
    el.inert = !next.length
    current = next.slice()
    committed = current
    for (const f of fields.values()) f.refresh()
    applyVisibility()
  }
  for (const group of groups) {
    const children = group.fields.map(
      ({ key, path = key.split('.'), validate, visibleWhen, ...spec }) => {
        if (fields.has(key)) throw new TypeError('Duplicate property key: ' + key)
        const wrap = element('div', 'morsPropertyWrap'),
          error = element('small'),
          hint = element('span')
        hint.textContent = msg('mixed')
        hint.className = 'morsMixed'
        error.setAttribute('role', 'alert')
        const vector = spec.kind === 'vector'
        const read = (target) => readPath(target, path) ?? spec.value
        function feedback(message) {
          error.textContent = message || ''
          error.hidden = !message
          wrap.classList.toggle('invalid', !!message)
          return !message
        }
        function prepare(next, control, event) {
          if (!committed.length || destroyed) return
          const result = []
          const first = read(committed[0])
          for (const target of committed) {
            const base = read(target)
            const value = resolve(spec, base, next, control, event, first)
            const message = value === undefined ? msg('mismatch') : validate?.(value, committed)
            if (message) {
              feedback(message)
              return
            }
            result.push(patch(target, path, value))
          }
          if (!error.hidden) feedback()
          return result
        }
        // Discrete controls can deliver change and commit in one stack. A preview may
        // synchronously replace the selection before the second callback arrives.
        let previewRevision
        function publish(next, control, event) {
          const owner = revision
          displayMixed()
          spec.onChange?.(next, control, event)
          if (owner === revision && !destroyed) onChange?.(key, next, current[0], current.slice())
        }
        function restore(control, event) {
          if (current === committed) return
          current = committed
          publish(read(current[0]), control, event)
        }
        function change(next, control, event) {
          previewRevision = revision
          if (event?.phase === 'cancel') {
            previewRevision = undefined
            return restore(control, event)
          }
          const result = prepare(next, control, event)
          if (!result) return
          current = result
          publish(read(current[0]), control, event)
        }
        function commit(next, control, event) {
          const stale = previewRevision !== undefined && previewRevision !== revision
          previewRevision = undefined
          if (stale || destroyed || !row) return
          const result = prepare(next, control, event)
          if (!result) {
            if (!destroyed && committed.length) {
              restore(control, event)
              row.setValue(read(committed[0]))
              onError?.(key, error.textContent)
            }
            return
          }
          const previous = committed
          const changed = result.some((target, i) => !sameValue(read(previous[i]), read(target)))
          committed = current = changed ? result : previous
          displayMixed()
          const value = read(result[0])
          if (changed) {
            if (conditional) applyVisibility()
            onMutation?.({ key, path, value, targets: result.slice(), previous: previous.slice() })
          }
          spec.onCommit?.(value, control, event)
          onCommit?.(key, value, result[0])
        }
        let row, dimension
        function displayMixed() {
          const first = read(current[0])
          if (vector && row.setMixed) {
            hint.hidden = true
            row.setMixed(
              current.length > 1 && Array.isArray(first)
                ? first.map((value, i) =>
                    current.some((target, j) => j > 0 && !Object.is(value, read(target)?.[i])),
                  )
                : [],
            )
          } else {
            hint.hidden = !current.some((t, i) => i > 0 && !sameValue(first, read(t)))
          }
        }
        const initial = readPath(defaults, path) ?? spec.defaultValue
        function mount() {
          const view = propertyField({
            ...spec,
            value: read(current[0]),
            onChange: (...args) => {
              if (row === view) change(...args)
            },
            onCommit: (...args) => {
              if (row === view) commit(...args)
            },
            onCancel: () => {
              if (row !== view || destroyed) return
              restore()
              refresh()
              spec.onCancel?.()
            },
          })
          row = view
          row.append(hint)
          if (initial !== undefined)
            row.append(
              button({
                label: msg('resetName') + spec.label,
                disabled: spec.disabled,
                icon: 'reload',
                iconOnly: true,
                size: 'compact',
                tone: 'quiet',
                onClick: () => {
                  if (row !== view || destroyed) return
                  row.setValue(initial)
                  change(initial)
                  commit(initial)
                },
              }),
            )
          row.dataset.key = key
          wrap.replaceChildren(row, error)
        }
        function refresh() {
          const first = read(current[0])
          const available =
            current.length &&
            (!selection || current.every((t) => read(t) !== undefined)) &&
            (!vector || current.every((t) => read(t)?.length === first?.length))
          if (!available || !row || (vector && dimension !== first?.length) || first === undefined) {
            row?.destroy?.()
            row = undefined
            if (!available) {
              wrap.replaceChildren()
              return
            }
            dimension = first?.length
            mount()
          } else row.setValue(first)
          displayMixed()
          let message
          if (validate)
            for (const t of current) {
              message = validate(read(t), current)
              if (message) break
            }
          feedback(message)
        }
        fields.set(key, {
          wrap,
          root: path[0],
          get row() {
            return row
          },
          visibleWhen,
          refresh,
          search: [group.label, group.subtitle, key, spec.label, spec.search].join(' ').toLowerCase(),
        })
        refresh()
        return wrap
      },
    )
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
  applyVisibility()
  return Object.assign(el, {
    setTargets,
    cancelEdit,
    destroy() {
      if (destroyed) return
      cancelEdit()
      destroyed = true
      el.inert = true
      for (const f of fields.values()) f.row?.destroy?.()
    },
    getTargets: () => current.slice(),
    setValue(v) {
      if (destroyed) return
      const changed = [...fields.values()].filter((f) => Object.hasOwn(v, f.root))
      for (const f of changed) f.row?.cancelEdit?.()
      const patchTargets = (targets) => targets.map((t) => ({ ...t, ...v }))
      const next = patchTargets(committed)
      current = current === committed ? next : patchTargets(current)
      committed = next
      for (const f of changed) f.refresh()
      applyVisibility()
    },
    setFilter(query) {
      filter = query.trim().toLowerCase()
      applyVisibility()
    },
  })
}
