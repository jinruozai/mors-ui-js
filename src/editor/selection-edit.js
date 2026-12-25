import { axisOptions, axisValue, updateVector } from '../standard/edit.js'

// Keep caller-owned data immutable. Only copy the changed path for each selected object.
export function readPath(object, path) {
  return path.reduce((item, k) => item?.[k], object)
}
// Form values are data. Unchanged branches share identity, and collection order is editable.
export function sameValue(a, b) {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a))
    return Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]))
  if (Array.isArray(b)) return false
  const keys = Object.keys(a),
    other = Object.keys(b)
  return keys.length === other.length && keys.every((k, i) => k === other[i] && sameValue(a[k], b[k]))
}

export function patch(object, [key, ...rest], value) {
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
// Replay an edit on each object's own collection. Never copy siblings from the first selection.
function collectionEdit(base, next, path, event) {
  const slot = path.at(-1)
  const parent = path.slice(0, -1)
  const source = readPath(base, parent)
  const result = readPath(next, parent)
  const action = event?.action
  if (!action) {
    if (source == null || !Object.hasOwn(source, slot)) return
    return patch(base, path, result[slot])
  }
  if (Array.isArray(source) && Array.isArray(result)) {
    const copy = source.slice()
    if (action === 'insert') copy.push(result[slot])
    else if (action === 'remove' && slot < copy.length) copy.splice(slot, 1)
    else if (action === 'move' && Math.max(slot, event.from) < copy.length)
      copy.splice(slot, 0, copy.splice(event.from, 1)[0])
    else return
    return patch(base, parent, copy)
  }
  if (!source || !result) return
  const keys = Object.keys(result)
  const entries = []
  for (const key of keys) {
    const old = action === 'rename' && key === slot ? event.from : key
    if (action === 'insert' && key === slot && !Object.hasOwn(source, key))
      entries.push([key, result[key]])
    else if (Object.hasOwn(source, old)) entries.push([key, source[old]])
    else return
  }
  const delta = action === 'insert' ? 1 : action === 'remove' ? -1 : 0
  if (
    keys.length !== Object.keys(source).length + delta ||
    (action === 'remove' && !Object.hasOwn(source, slot))
  )
    return
  return patch(base, parent, Object.fromEntries(entries))
}

// Resolve every preview against the start snapshot. Repeated moves must not compound.
export function resolve(spec, base, next, control, event, first) {
  const relative = spec.dragMode === 'relative' && event?.source === 'drag'
  if (spec.kind === 'vector' && Number.isInteger(control) && Array.isArray(base)) {
    const i = control
    const value = relative
      ? axisValue(base[i] + (next[i] - event.initialValue[i]), axisOptions(spec, i))
      : next[i]
    return updateVector(base, i, value, event?.linked ?? spec.linked, spec)
  }
  if (relative && typeof base === 'number')
    return axisValue(base + (next - event.initialValue), {
      ...spec,
      precision: spec.precision ?? 10,
    })
  if (['struct', 'array', 'dict'].includes(spec.kind) && Array.isArray(control) && control.length) {
    if (
      spec.kind === 'array' &&
      spec.itemKey &&
      base !== first &&
      (base.length !== first.length ||
        !base.every((v, i) => Object.is(spec.itemKey(v), spec.itemKey(first[i]))))
    )
      return
    return base === first ? next : collectionEdit(base, next, control, event)
  }
  return next
}
