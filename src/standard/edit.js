import { bounded } from '../core.js'

// Both native controls and pointer gestures have a single owner of the edit boundary.
export function editSession(options, control) {
  let active
  function begin(source, initialValue) {
    if (active) return
    active = { source, initialValue }
    options.onEdit?.({ ...active, phase: 'begin', value: initialValue })
  }
  function update(value) {
    if (!active) return
    const current = active
    const event = { ...current, phase: 'update', value }
    options.onChange?.(value, control, event)
    if (current === active) options.onEdit?.(event)
  }
  function finish(cancelled, next) {
    if (!active) return
    const edit = active
    active = null
    const value = cancelled ? edit.initialValue : next
    const event = { ...edit, phase: cancelled ? 'cancel' : 'commit', value }
    if (cancelled) {
      options.onChange?.(value, control, event)
      options.onCancel?.()
    } else options.onCommit?.(value, control, event)
    options.onEdit?.(event)
  }
  return {
    begin,
    update,
    commit: (value) => finish(false, value),
    cancel: () => finish(true),
    get active() {
      return active
    },
  }
}

export function axisOptions(options, index) {
  return { step: 0.01, precision: 2, ...options, ...options.bounds?.[index] }
}

export function axisValue(value, options) {
  const digits = bounded(options.precision ?? 2, 0, 10)
  return bounded(Number(value.toFixed(digits)), options.min ?? -Infinity, options.max ?? Infinity)
}

export function updateVector(base, index, next, linked, options) {
  const values = base.slice()
  values[index] = next
  if (linked) {
    for (let i = 0; i < values.length; i++) {
      if (i === index) continue
      const value = base[index] === 0 ? base[i] + next : (base[i] * next) / base[index]
      values[i] = axisValue(value, axisOptions(options, i))
    }
  }
  return values
}

// Keep native keyboard navigation, range hit testing and IME composition.
export function bindNative(field, opt, read, paint) {
  const edit = editSession(opt, field)
  const life = new AbortController()
  const listener = { signal: life.signal }
  let initial = read(),
    pointer = null,
    discarded = false
  function sync(value) {
    paint(value)
    if (!edit.active) initial = read()
  }
  function cancelEdit() {
    if (pointer) discarded = true
    if (!edit.active) return
    discarded = true
    initial = edit.active.initialValue
    paint(initial)
    edit.cancel()
  }
  function finishPointer() {
    pointer?.abort()
    pointer = null
  }
  if (field.type === 'range') {
    field.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button || field.disabled) return
        finishPointer()
        pointer = new AbortController()
        discarded = false
        initial = read()
        const capture = { capture: true, signal: pointer.signal }
        window.addEventListener(
          'keydown',
          (event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              cancelEdit()
              discarded = true
            }
          },
          capture,
        )
        function release(event) {
          if (event.pointerId != null && event.pointerId !== e.pointerId) return
          if (event.type !== 'pointerup') cancelEdit()
          finishPointer()
        }
        for (const name of ['pointerup', 'pointercancel', 'blur'])
          window.addEventListener(name, release, { signal: pointer.signal })
      },
      listener,
    )
  }
  field.addEventListener(
    'focus',
    () => {
      if (!pointer && !edit.active) {
        initial = read()
        discarded = false
      }
    },
    listener,
  )
  field.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing) return
      if (event.key === 'Escape' && edit.active) {
        event.preventDefault()
        event.stopPropagation()
        cancelEdit()
        field.blur()
      } else if (!pointer) discarded = false
    },
    listener,
  )
  field.addEventListener(
    'input',
    () => {
      // Firefox can dispatch one more native input after pointerup. A new pointer,
      // focus or keyboard gesture explicitly re-arms the slider.
      if (discarded && field.type === 'range') {
        paint(initial)
        return
      }
      discarded = false
      edit.begin(pointer ? 'range' : 'input', initial)
      const value = read()
      paint(value)
      edit.update(value)
    },
    listener,
  )
  field.addEventListener(
    'change',
    () => {
      if (discarded || !edit.active) return
      initial = read()
      if (edit.active.source === 'range' && initial === edit.active.initialValue) edit.cancel()
      else edit.commit(initial)
    },
    listener,
  )
  field.addEventListener(
    'blur',
    () => {
      if (!pointer && edit.active) {
        initial = read()
        edit.commit(initial)
      }
    },
    listener,
  )
  return {
    setValue: sync,
    cancelEdit,
    destroy() {
      cancelEdit()
      finishPointer()
      life.abort()
      field.disabled = true
    },
  }
}
