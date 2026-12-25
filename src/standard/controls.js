import { msg } from './locale.js'
import { axisOptions, bindNative, editSession, updateVector } from './edit.js'
import {
  controlEvents,
  icon,
  element,
  size,
  layout,
  cancelDrag,
  dragSession,
  scaleFor,
  decimalPlaces,
  bounded,
} from '../core.js'
import { popover } from './popover.js'
function bindToggle(el, change) {
  el.addEventListener('click', () => {
    const next = el.getAttribute('aria-pressed') !== 'true'
    el.setAttribute('aria-pressed', String(next))
    change?.(next, el)
  })
  return el
}
function button(opt = {}) {
  const tone = ['primary', 'secondary', 'plain', 'quiet', 'danger'].includes(opt.tone)
    ? opt.tone
    : 'secondary'
  if (opt.on && opt.off) {
    const b = button({
      ...opt,
      on: undefined,
      off: undefined,
      pressed: !!opt.pressed,
      onChange: (v) => {
        paint(v)
        opt.onChange?.(v, b)
      },
    })
    function paint(v) {
      const state = v ? opt.on : opt.off
      b.replaceChildren()
      if (state.icon) b.append(icon(state.icon))
      if (!opt.iconOnly) b.append(state.label)
      b.title = state.title || state.label
      b.setAttribute('aria-label', state.label)
      b.setAttribute('aria-pressed', String(v))
    }
    paint(!!opt.pressed)
    return Object.assign(b, { setValue: paint })
  }
  const el = size(element('button', 'morsButton ' + tone), opt)
  el.type = 'button'
  if (opt.busy) {
    el.disabled = true
    el.setAttribute('aria-busy', 'true')
  }
  if (opt.icon || opt.busy) el.append(icon(opt.busy ? 'reload' : opt.icon))
  if (opt.iconOnly) el.classList.add('iconOnly')
  if (opt.content != null) el.append(opt.content)
  else if (!opt.iconOnly) el.append(opt.label || '')
  if (opt.iconOnly && opt.label && !opt.title) el.title = opt.label
  if (opt.pressed != null) {
    el.setAttribute('aria-pressed', String(opt.pressed))
    bindToggle(el, opt.onChange)
  }
  if (opt.onClick) el.addEventListener('click', opt.onClick)
  return el
}
function nativeValue(el, opt) {
  const getValue = () => el.value
  const paint = (v) => {
    if (el.value !== v) el.value = v
  }
  return Object.assign(el, { getValue }, bindNative(el, opt, getValue, paint))
}
function input(opt = {}) {
  const el = size(element('input', 'morsField'), opt)
  el.type = opt.type || 'text'
  el.placeholder = opt.placeholder || ''
  for (const key of ['min', 'max', 'step', 'value']) if (opt[key] != null) el[key] = opt[key]
  if (el.type !== 'number') return nativeValue(el, opt)
  if (opt.scrub !== false) return bindNumber(el, { ...opt, host: el })
  // The host may later bind scrubbing. Leave the native control without a second edit session.
  if (opt.onChange) el.addEventListener('input', () => opt.onChange(el.valueAsNumber, el))
  if (opt.onCommit) el.addEventListener('change', () => opt.onCommit(el.valueAsNumber, el))
  return Object.assign(el, {
    getValue: () => el.valueAsNumber,
    setValue(value) {
      el.valueAsNumber = value
    },
  })
}
function textarea(opt = {}) {
  const el = size(element('textarea', 'morsField'), opt)
  el.rows = opt.rows ?? 3
  el.placeholder = opt.placeholder || ''
  el.value = opt.value || ''
  return nativeValue(el, opt)
}
function select(opt = {}) {
  const el = size(element('select', 'morsField'), opt)
  for (const item of opt.options || []) {
    const option = new Option(item.label ?? item, item.value ?? item)
    option.disabled = !!item.disabled
    el.add(option)
  }
  if (opt.value != null) el.value = opt.value
  return discrete(el, el, opt, 'value')
}
function discrete(row, control, opt, key) {
  if (opt.onChange || opt.onCommit)
    control.addEventListener('change', () => {
      const value = control[key]
      opt.onChange?.(value, control)
      opt.onCommit?.(value, control)
    })
  return Object.assign(row, {
    getValue: () => control[key],
    setValue(value) {
      control[key] = value
    },
  })
}
function choice(opt, control) {
  const label = size(element('label', 'morsChoice'), opt)
  const title = element('span', 'morsLabel')
  title.textContent = opt.label || ''
  label.append(title, control)
  return label
}
function toggle(opt = {}) {
  const control = size(element('input', 'morsSwitch'), opt)
  control.type = 'checkbox'
  control.checked = !!opt.value
  control.setAttribute('role', 'switch')
  return discrete(choice(opt, control), control, opt, 'checked')
}
function paintRange(control, value, unit = '%', out = control.nextElementSibling) {
  const start = Number(control.min) || 0,
    stop = control.max === '' ? 100 : Number(control.max)
  const fill = stop === start ? 0 : ((value - start) / (stop - start)) * 100
  control.style.setProperty('--fill', Math.min(100, Math.max(0, fill)) + '%')
  const next = value + unit
  if (out?.matches('.morsNumber')) out.setValue(Number(value))
  else if (out && out.textContent !== next) out.textContent = next
}
function slider(opt = {}) {
  const control = size(element('input', 'morsRange'), opt)
  control.type = 'range'
  control.min = opt.min ?? 0
  control.max = opt.max ?? 100
  control.step = opt.step ?? 1
  if (opt.value != null) control.value = opt.value
  const row = size(element('div', 'morsChoice morsSlider'), opt)
  const label = element('span', 'morsLabel')
  label.textContent = opt.label || ''
  const numeric = numberInput({
    size: 'compact',
    inline: !opt.boxed,
    label: (opt.label || msg('number')) + msg('numericSuffix'),
    dragLabel: label,
    disabled: opt.disabled,
    value: control.valueAsNumber,
    min: +control.min,
    max: +control.max,
    step: +control.step,
    precision: opt.precision,
    suffix: opt.unit ?? '%',
    onEdit: opt.onEdit,
    onCancel: opt.onCancel,
    onChange(value, field, event) {
      control.value = value
      paint()
      opt.onChange?.(control.valueAsNumber, control, event)
    },
    onCommit(value, field, event) {
      range.setValue(control.valueAsNumber)
      opt.onCommit?.(control.valueAsNumber, control, event)
    },
  })
  function paint() {
    paintRange(control, control.value, '', null)
  }
  const range = bindNative(
    control,
    opt,
    () => control.valueAsNumber,
    (value) => {
      if (control.valueAsNumber !== value) control.value = value
      numeric.setValue(control.valueAsNumber)
      paint()
    },
  )
  row.setValue = range.setValue
  row.getValue = () => control.valueAsNumber
  row.cancelEdit = () => {
    range.cancelEdit()
    numeric.cancelEdit()
  }
  row.destroy = () => {
    range.destroy()
    numeric.destroy()
    row.inert = true
  }
  row.append(label, control, numeric)
  if (opt.orientation === 'vertical') row.classList.add('morsVertical')
  paint()
  return row
}
function segment(opt = {}) {
  const entries = opt.options || [],
    first = entries.findIndex((entry) => !entry.disabled),
    buttons = entries.map((entry, i) => {
      const key = entry.value ?? entry
      const el = button({
        label: entry.label ?? entry,
        size: opt.size || 'compact',
        tone: 'quiet',
        icon: entry.icon,
        disabled: opt.disabled || entry.disabled,
      })
      el.setAttribute('aria-pressed', opt.value != null ? opt.value === key : i === first)
      el.addEventListener('click', () => {
        buttons.forEach((btn) => btn.setAttribute('aria-pressed', btn === el))
        opt.onChange?.(key, el)
        opt.onCommit?.(key, el)
      })
      el.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
        event.preventDefault()
        const enabled = buttons.filter((b) => !b.disabled)
        const next =
          enabled[
            (enabled.indexOf(el) + (event.key === 'ArrowLeft' ? -1 : 1) + enabled.length) %
              enabled.length
          ]
        if (!next) return
        next.focus()
        next.click()
      })
      return el
    })
  const keys = entries.map((entry) => entry.value ?? entry)
  return Object.assign(layout('segment', buttons, opt), {
    setValue(next) {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', keys[i] === next))
    },
    getValue() {
      return keys[buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true')]
    },
  })
}
function check(opt = {}) {
  const control = size(element('input'), opt)
  control.type = opt.radio ? 'radio' : 'checkbox'
  if (opt.name) control.name = opt.name
  control.checked = !!opt.value
  const row = size(element('label', 'morsCheck'), opt)
  const mark = element('span')
  mark.append(icon('check'))
  row.append(control, mark, opt.label || '')
  return discrete(row, control, opt, 'checked')
}
let groupID = 0
function radioGroup(opt = {}) {
  const name = opt.name || 'mors-radio-' + ++groupID
  const keys = opt.options.map((item) => item.value ?? item)
  const first = opt.options.findIndex((item) => !item.disabled)
  const items = opt.options.map((item, i) => {
    const value = item.value ?? item
    return check({
      radio: true,
      label: item.label ?? item,
      size: opt.size,
      name,
      disabled: opt.disabled || item.disabled,
      value: opt.value != null ? opt.value === value : i === first,
      onChange: (on, control) => {
        if (on) {
          opt.onChange?.(value, control)
          opt.onCommit?.(value, control)
        }
      },
    })
  })
  const group = layout('stack', items, { label: opt.label, gap: 4 })
  group.setAttribute('role', 'radiogroup')
  return Object.assign(group, {
    setValue(v) {
      items.forEach((row, i) => row.setValue(v === keys[i]))
    },
    getValue: () => keys[items.findIndex((row) => row.getValue())],
  })
}
function paintProgress(el, value) {
  const n = Math.round(Math.max(0, Math.min(100, Number(value) || 0)))
  el.classList.remove('morsPending')
  el.removeAttribute('aria-busy')
  if (el.classList.contains('morsCircleProgress')) el.style.setProperty('--progress', n + '%')
  if (el.getAttribute('role') === 'progressbar') el.setAttribute('aria-valuenow', n)
  el.querySelector('output').textContent = n + '%'
  el.querySelector('i').style.transform = 'scaleX(' + n / 100 + ')'
}
function progress(opt = {}) {
  const el = size(element('div', 'morsProgress'), opt),
    title = element('span'),
    track = element('span', 'morsMeter')
  el.setAttribute('role', 'progressbar')
  el.setAttribute('aria-valuemin', '0')
  el.setAttribute('aria-valuemax', '100')
  title.append(opt.label || '', element('output'))
  track.append(element('i'))
  if (opt.shape === 'circle') el.classList.add('morsCircleProgress')
  el.append(title, track)
  // The public paintProgress helper and setValue share the same rendered value.
  let last
  function getValue() {
    return el.hasAttribute('aria-valuenow') ? Number(el.getAttribute('aria-valuenow')) : undefined
  }
  function setIndeterminate(pending) {
    if (pending === el.classList.contains('morsPending')) return
    if (!pending) return paintProgress(el, last)
    last = getValue()
    el.classList.add('morsPending')
    el.setAttribute('aria-busy', 'true')
    el.removeAttribute('aria-valuenow')
    el.style.removeProperty('--progress')
    track.firstChild.style.removeProperty('transform')
    title.querySelector('output').textContent = ''
  }
  paintProgress(el, opt.value)
  if (opt.indeterminate) setIndeterminate(true)
  return Object.assign(el, { getValue, setValue: (v) => paintProgress(el, v), setIndeterminate })
}
function bindNumber(field, opt = {}) {
  if (field.closest('.morsNumber')) return field.closest('.morsNumber')
  const step = Math.abs(Number(opt.step ?? field.step)) || 1
  const precision = bounded(opt.precision ?? (step >= 1 ? 0 : Math.max(3, decimalPlaces(step))), 0, 10)
  const normal = (n) =>
    bounded(
      Number(n.toFixed(precision)),
      field.min === '' ? -Infinity : Number(field.min),
      field.max === '' ? Infinity : Number(field.max),
    )
  const radix = opt.radix === 'hex' ? 16 : opt.radix === 'bin' ? 2 : 10
  const parse = () => {
    if (radix === 10) return field.valueAsNumber
    const raw = field.value.trim()
    if (!(radix === 16 ? /^-?[0-9a-f]+$/i : /^-?[01]+$/).test(raw)) return NaN
    return parseInt(raw, radix)
  }
  const format = (value) =>
    radix === 10 ? String(value) : Math.trunc(value).toString(radix).toUpperCase()
  if (radix !== 10) {
    const start = field.valueAsNumber
    field.type = 'text'
    field.value = format(start)
  }
  const read = () => (Number.isFinite(parse()) ? parse() : 0)
  const host = opt.host || element('span', 'morsField morsNumber')
  if (!opt.host) {
    if (field.parentNode) field.replaceWith(host)
    if (opt.size === 'compact' || field.classList.contains('compact')) host.classList.add('compact')
    if (opt.size === 'large') host.classList.add('large')
    host.append(field)
  }
  host.classList.add('morsNumber')
  if (opt.inline) host.classList.add('morsInline')
  host.getValue = read
  host.setValue = (value) => {
    if (parse() !== value) field.value = format(normal(value))
    if (!edit.active) initial = read()
  }
  if (host !== field && opt.axis) {
    const axis = element('span', 'morsAxis')
    axis.textContent = opt.axis
    axis.dataset.axis = opt.axis.toUpperCase()
    axis.setAttribute('aria-hidden', 'true')
    host.prepend(axis)
  }
  if (host !== field && opt.suffix) {
    const unit = element('span', 'morsSuffix')
    unit.textContent = opt.suffix
    host.append(unit)
  }
  if (host !== field) field.classList.remove('morsField', 'compact', 'large')
  field.step = 'any'
  host.title = opt.hint || opt.title || msg('scrub')
  let initial = read(),
    stop = null,
    discard = false
  const lifecycle = new AbortController()
  const listener = { signal: lifecycle.signal }
  const edit = editSession(opt, field)
  const emit = (type) => field.dispatchEvent(new Event(type, { bubbles: true }))
  const write = (value) => {
    if (parse() === value) return false
    field.value = format(value)
    emit('input')
    return true
  }
  function rollback() {
    if (!edit.active) return
    discard = true
    try {
      initial = edit.active.initialValue
      write(initial)
      edit.cancel()
      if (document.activeElement === field) field.blur()
    } finally {
      discard = false
    }
  }
  function cancelEdit() {
    if (stop) stop()
    else rollback()
  }
  function nudge(delta, event) {
    const base = read()
    const next = normal(base + delta * step * scaleFor(event))
    if (next === base) return
    edit.begin('step', initial)
    if (write(next)) emit('change')
  }
  field.addEventListener(
    'focus',
    () => {
      initial = read()
      host.classList.add('typing')
    },
    listener,
  )
  field.addEventListener(
    'blur',
    () => {
      host.classList.remove('typing')
      if (discard || stop) return
      // A native input can return to its starting string without a change event.
      if (edit.active) {
        if (!Number.isFinite(parse())) rollback()
        else emit('change')
      } else if (!Number.isFinite(parse())) field.value = format(initial)
    },
    listener,
  )
  field.addEventListener(
    'input',
    () => {
      if (discard) return
      edit.begin('input', initial)
      if (Number.isFinite(parse())) edit.update(normal(read()))
    },
    listener,
  )
  field.addEventListener(
    'change',
    (event) => {
      // A native blur may repeat a step already committed through a synthetic change.
      if (event.isTrusted && !edit.active && parse() === initial) {
        event.stopImmediatePropagation()
        return
      }
      if (discard || !Number.isFinite(parse())) {
        event.stopImmediatePropagation()
        if (!discard) rollback()
        return
      }
      edit.begin('input', initial)
      const next = normal(read())
      write(next)
      initial = next
      edit.commit(next)
    },
    { ...listener, capture: true },
  )
  field.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing) return
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        cancelEdit()
        field.blur()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        field.blur()
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
        nudge(event.key === 'ArrowUp' ? 1 : -1, event)
      }
    },
    listener,
  )
  host.addEventListener(
    'click',
    (event) => {
      if (event.detail && !event.target.closest('button') && event.target !== field)
        event.preventDefault()
    },
    listener,
  )
  function startScrub(event) {
    if (
      stop ||
      !event.isPrimary ||
      event.button ||
      field.disabled ||
      field.readOnly ||
      event.target.closest('button')
    )
      return
    if (document.activeElement === field && event.target === field) return
    event.preventDefault()
    if (document.activeElement?.matches('input,textarea,select')) document.activeElement.blur()
    if (!host.isConnected || lifecycle.signal.aborted) return
    opt.onGrab?.()
    const base = read()
    let started = false,
      raw = base,
      previous = event.clientX
    function clean() {
      stop = null
      host.classList.remove('scrubbing')
      if (started) document.documentElement.classList.remove('morsScrubbing')
    }
    stop = dragSession(host, event, {
      threshold: 3,
      move(e) {
        if (!started) {
          started = true
          host.classList.add('scrubbing')
          document.documentElement.classList.add('morsScrubbing')
          edit.begin('drag', base)
        }
        raw = bounded(
          raw + (e.clientX - previous) * step * scaleFor(e),
          field.min === '' ? -Infinity : Number(field.min),
          field.max === '' ? Infinity : Number(field.max),
        )
        previous = e.clientX
        if (edit.active) write(normal(raw))
      },
      end() {
        clean()
        if (read() !== base) emit('change')
        else rollback()
      },
      cancel() {
        clean()
        rollback()
      },
      tap() {
        clean()
        field.focus({ preventScroll: true })
        field.select()
      },
    })
  }
  host.addEventListener('pointerdown', startScrub, listener)
  if (opt.dragLabel) {
    opt.dragLabel.classList.add('morsDragLabel')
    opt.dragLabel.addEventListener('pointerdown', startScrub, listener)
    opt.dragLabel.addEventListener(
      'click',
      (e) => {
        if (e.detail) e.preventDefault()
      },
      listener,
    )
  }
  return Object.assign(host, {
    cancelEdit,
    destroy() {
      cancelEdit()
      lifecycle.abort()
      host.inert = true
      host.classList.remove('typing')
      opt.dragLabel?.classList.remove('morsDragLabel')
    },
  })
}
function numberInput(opt = {}) {
  if (opt.percent) {
    const display = (v) => Number((v * 100).toPrecision(14))
    const ratio = (e) => ({ ...e, value: e.value / 100, initialValue: e.initialValue / 100 })
    const host = numberInput({
      ...opt,
      percent: false,
      suffix: opt.suffix ?? '%',
      value: display(opt.value ?? 0),
      min: opt.min == null ? undefined : display(opt.min),
      max: opt.max == null ? undefined : display(opt.max),
      step: opt.step == null ? 1 : display(opt.step),
      onChange: (v, f, e) => opt.onChange?.(v / 100, f, ratio(e)),
      onCommit: (v, f, e) => opt.onCommit?.(v / 100, f, ratio(e)),
      onEdit: (e) => opt.onEdit?.(ratio(e)),
    })
    const { setValue, getValue } = host
    return Object.assign(host, {
      setValue: (v) => setValue(display(v)),
      getValue: () => getValue() / 100,
    })
  }
  if (opt.radix && opt.radix !== 'dec')
    opt = { ...opt, precision: 0, step: Math.max(1, Math.round(opt.step ?? 1)) }

  const field = input({
    type: 'number',
    scrub: false,
    label: opt.label || opt.axis || msg('number'),
    min: opt.min,
    max: opt.max,
    value: opt.value ?? 0,
    disabled: opt.disabled,
  })
  field.value = bounded(field.valueAsNumber, opt.min ?? -Infinity, opt.max ?? Infinity)
  return bindNumber(field, opt)
}
function vectorInput(opt = {}) {
  const initial = opt.value ?? [0, 0, 0]
  const axes = opt.labels ?? ['X', 'Y', 'Z', 'W']
  let values = initial.map((v, i) => {
    const s = axisOptions(opt, i)
    return bounded(v, s.min ?? -Infinity, s.max ?? Infinity)
  })
  let linked = !!opt.linked,
    base
  function vectorEvent(e, i) {
    return { ...e, value: values.slice(), initialValue: base.slice(), index: i, linked }
  }
  const controls = values.map((value, i) =>
    numberInput({
      ...axisOptions(opt, i),
      value,
      label: (opt.label || '') + ' ' + axes[i],
      axis: axes[i],
      onChange(next, field, event) {
        values = event.phase === 'cancel' ? base.slice() : updateVector(base, i, next, linked, opt)
        if (linked)
          controls.forEach((control, j) => {
            if (i !== j) control.setValue(values[j])
          })
        opt.onComponentChange?.(i, next)
        opt.onChange?.(values.slice(), i, vectorEvent(event, i))
      },
      onCommit(next, field, event) {
        opt.onCommit?.(values.slice(), i, vectorEvent(event, i))
      },
      onEdit(e) {
        if (e.phase === 'begin') base = values.slice()
        opt.onComponentEdit?.(i, e)
        opt.onEdit?.(vectorEvent(e, i))
      },
    }),
  )
  const row = layout('morsVector', controls, { gap: 5, label: opt.label })
  row.style.setProperty('--mors-axes', controls.length)
  const inputs = controls.map((control) => control.querySelector('input'))
  row.setMixed = (flags) => {
    controls.forEach((control, i) => {
      const mixed = !!flags[i]
      if (control.hasAttribute('data-mixed') === mixed) return
      control.toggleAttribute('data-mixed', mixed)
      if (mixed) inputs[i].setAttribute('aria-description', msg('mixed'))
      else inputs[i].removeAttribute('aria-description')
    })
  }
  if (opt.layout === 'column') row.classList.add('morsColumn')
  else if (controls.length === 4) row.classList.add('morsFour')
  row.setValue = (next) => {
    controls.forEach((control, i) => {
      control.setValue(next[i])
      values[i] = control.getValue()
    })
  }
  row.getValue = () => values.slice()
  row.cancelEdit = () => controls.forEach((c) => c.cancelEdit())
  row.destroy = () => {
    controls.forEach((c) => c.destroy())
    row.inert = true
    if (opt.linked !== undefined) row.lastElementChild.disabled = true
  }
  if (opt.linked !== undefined)
    row.append(
      button({
        label: msg('link'),
        icon: 'link',
        iconOnly: true,
        pressed: linked,
        size: 'compact',
        tone: 'quiet',
        disabled: opt.disabled,
        onChange: (on) => {
          linked = on
        },
      }),
    )
  return row
}

function rangeSlider(opt = {}) {
  const min = opt.min ?? 0,
    max = opt.max ?? 100,
    step = Math.abs(opt.step) || 1
  const limit = (n) =>
    bounded(
      Number(
        (min + Math.round((n - min) / step) * step).toFixed(
          Math.min(10, Math.max(decimalPlaces(min), decimalPlaces(step))),
        ),
      ),
      min,
      max,
    )
  const values = (opt.value || [min, max]).map(limit).sort((a, b) => a - b)
  const rail = element('div', 'morsRail'),
    fill = element('div', 'morsBand')
  const numbers = values.map((value, i) =>
    numberInput({
      label: (opt.label || msg('range')) + (i ? msg('upper') : msg('lower')),
      size: 'compact',
      inline: true,
      min,
      max,
      step,
      value,
      disabled: opt.disabled,
      onChange: (n) => set(i, n, i),
      onCommit() {
        paint()
        opt.onCommit?.(values.slice())
      },
    }),
  )
  const out = layout('morsEnds', [numbers[0], '–', numbers[1], opt.unit || ''], { gap: 4 })
  const row = layout('stack morsInterval', [out, rail], opt)
  const events = controlEvents(row)
  const knobs = values.map((v, i) => {
    const knob = size(element('button', 'morsKnob'), {
      disabled: opt.disabled,
      label: (opt.label || msg('range')) + (i ? msg('upper') : msg('lower')),
    })
    knob.type = 'button'
    knob.setAttribute('role', 'slider')
    events.on(knob, 'keydown', (e) => {
      const delta = step * (e.shiftKey ? 10 : 1)
      const next = {
        ArrowLeft: (v) => v - delta,
        ArrowDown: (v) => v - delta,
        ArrowRight: (v) => v + delta,
        ArrowUp: (v) => v + delta,
        Home: () => min,
        End: () => max,
      }[e.key]
      if (next) {
        e.preventDefault()
        if (set(i, next(values[i]))) opt.onCommit?.(values.slice())
      }
    })
    return knob
  })
  rail.append(fill, ...knobs)
  function paint(skip = -1) {
    const pos = values.map((n) => (100 * (n - min)) / (max - min || 1))
    knobs.forEach((knob, i) => {
      knob.style.left = pos[i] + '%'
      knob.setAttribute('aria-valuenow', values[i])
      knob.setAttribute('aria-valuemin', i ? values[0] : min)
      knob.setAttribute('aria-valuemax', i ? max : values[1])
    })
    fill.style.left = pos[0] + '%'
    fill.style.right = 100 - pos[1] + '%'
    numbers.forEach((node, i) => {
      const field = node.querySelector('input')
      if (i && +field.min !== values[0]) field.min = values[0]
      else if (!i && +field.max !== values[1]) field.max = values[1]
      if (i !== skip) node.setValue(values[i])
    })
  }
  function set(i, v, skip) {
    const next = bounded(limit(v), i ? values[0] : min, i ? max : values[1])
    if (values[i] === next) return false
    values[i] = next
    paint(skip)
    opt.onChange?.(values.slice())
    return true
  }
  events.on(rail, 'pointerdown', (e) => {
    if (opt.disabled || e.button || !e.isPrimary) return
    e.preventDefault()
    const rect = rail.getBoundingClientRect(),
      read = (event) => min + ((event.clientX - rect.left) / rect.width) * (max - min)
    let i = knobs.indexOf(e.target)
    if (i < 0) i = Number(read(e) > (values[0] + values[1]) / 2)
    const start = values.slice(),
      offset = e.target === knobs[i] ? read(e) - values[i] : 0
    knobs[i].focus({ preventScroll: true })
    dragSession(rail, e, {
      move: (event) => {
        const v = read(event) - offset
        if (start[0] === start[1] && values[0] === values[1]) i = Number(v > values[0])
        set(i, v)
      },
      end() {
        if (values[i] !== start[i]) opt.onCommit?.(values.slice())
      },
      cancel() {
        set(i, start[i])
      },
    })
  })
  function cancelEdit() {
    cancelDrag(rail)
    numbers.forEach((number) => number.cancelEdit())
  }
  paint()
  return Object.assign(row, {
    cancelEdit,
    destroy() {
      events.destroy()
      cancelDrag(rail)
      numbers.forEach((number) => number.destroy())
    },
    getValue: () => values.slice(),
    setValue(pair) {
      const [low, high] = pair.map(limit).sort((a, b) => a - b)
      values[0] = low
      values[1] = high
      paint()
    },
  })
}
function tagInput(opt = {}) {
  const tags = [...new Set(opt.value || [])],
    box = size(element('div', 'morsField morsTags'), opt)
  const field = size(element('input'), { label: opt.label || msg('addTag'), disabled: opt.disabled })
  field.placeholder = opt.placeholder || msg('addTag')
  field.maxLength = opt.maxLength || 32
  const list = element('span', 'morsChips')
  box.append(list, field)
  function paint() {
    list.replaceChildren(
      ...tags.map((text, i) => {
        const chip = element('span', 'morsChip')
        chip.append(
          text,
          button({
            label: msg('removeName') + text,
            icon: 'close',
            iconOnly: true,
            tone: 'quiet',
            size: 'compact',
            disabled: opt.disabled,
            onClick: () => remove(i),
          }),
        )
        return chip
      }),
    )
  }
  function change() {
    paint()
    field.focus()
    opt.onChange?.(tags.slice())
    opt.onCommit?.(tags.slice())
  }
  function remove(i) {
    tags.splice(i, 1)
    change()
  }
  field.addEventListener('keydown', (e) => {
    if (e.isComposing) return
    if (e.key === 'Backspace' && !field.value && tags.length) {
      e.preventDefault()
      remove(tags.length - 1)
    }
    if (e.key === 'Escape' && field.value) {
      e.preventDefault()
      e.stopPropagation()
      field.value = ''
      return
    }
    if (!['Enter', ',', '，'].includes(e.key)) return
    e.preventDefault()
    const tag = field.value.trim()
    if (!tag || tags.includes(tag)) {
      field.value = ''
      return
    }
    if (tags.length >= (opt.max ?? Infinity)) return
    tags.push(tag)
    field.value = ''
    change()
  })
  box.addEventListener('click', (e) => {
    if (e.target === box) field.focus()
  })
  paint()
  return Object.assign(box, {
    getValue: () => tags.slice(),
    setValue(next) {
      tags.splice(0, tags.length, ...new Set(next))
      field.value = ''
      paint()
    },
  })
}
function combobox(opt = {}) {
  const host = size(element('div', 'morsField morsCombo'), opt),
    field = size(element('input'), { label: opt.label || msg('options'), disabled: opt.disabled })
  const normalize = (options) =>
    options.map((item) => (typeof item === 'string' ? { label: item, value: item } : item))
  let entries = normalize(opt.options || [])
  const list = element('div', 'morsSuggestions')
  const events = controlEvents(host)
  host.setOptions = (next) => {
    entries = normalize(next)
    const previous = current
    current =
      entries.find((item) => item.value === previous?.value) ?? (opt.freeText ? previous : undefined)
    if (scope && field.value !== previous?.label) show(field.value)
    else {
      field.value = current?.label ?? ''
      if (scope) show()
    }
  }
  let current = entries.find((item) => item.value === opt.value),
    items = [],
    index = 0,
    scope
  if (!current && opt.freeText && opt.value != null) current = { value: opt.value, label: opt.value }
  host.setValue = (value) => {
    current =
      entries.find((item) => item.value === value) ??
      (opt.freeText && value != null ? { label: value, value } : undefined)
    field.value = current?.label ?? ''
    if (scope) show()
  }
  host.getValue = () => current?.value
  field.value = current?.label || ''
  field.placeholder = opt.placeholder || msg('options')
  field.autocomplete = 'off'
  list.id = 'mors-options-' + ++groupID
  list.setAttribute('role', 'listbox')
  field.setAttribute('role', 'combobox')
  field.setAttribute('aria-controls', list.id)
  field.setAttribute('aria-autocomplete', 'list')
  field.setAttribute('aria-expanded', 'false')
  list.hidden = true
  host.append(icon('search'), field)
  host.cancelEdit = close
  host.destroy = () => {
    events.destroy()
    close()
    field.disabled = true
  }
  function close() {
    scope?.close(false)
  }
  function reset() {
    scope = null
    field.setAttribute('aria-expanded', 'false')
    field.removeAttribute('aria-activedescendant')
    field.value = current?.label || ''
  }
  function highlight(i) {
    if (!items.length) {
      field.removeAttribute('aria-activedescendant')
      return
    }
    list.children[index]?.setAttribute('aria-selected', 'false')
    index = (i + items.length) % items.length
    const item = list.children[index]
    item.setAttribute('aria-selected', 'true')
    field.setAttribute('aria-activedescendant', item.id)
    item.scrollIntoView({ block: 'nearest' })
  }
  function show(query = '') {
    if (field.disabled) return
    items = entries.filter(
      (item) => !item.disabled && item.label.toLowerCase().includes(query.trim().toLowerCase()),
    )
    list.replaceChildren(
      ...items.map((item, i) => {
        const el = element('div')
        el.textContent = item.label
        el.id = list.id + '-' + i
        el.setAttribute('role', 'option')
        el.dataset.index = i
        return el
      }),
    )
    if (!items.length) list.textContent = opt.empty || msg('noMatches')
    if (!scope) {
      list.hidden = false
      const popup = popover({
        anchor: host,
        content: list,
        role: 'presentation',
        escape: false,
        matchWidth: true,
        onClose: reset,
      })
      if (!popup.isConnected) return
      scope = popup
      scope.classList.add('morsComboSurface')
      field.setAttribute('aria-expanded', 'true')
    }
    scope.reposition()
    highlight(query ? 0 : Math.max(0, items.indexOf(current)))
  }
  function choose(i) {
    if (!scope || !items[i]) return
    current = items[i]
    close()
    field.blur()
    opt.onChange?.(current.value, field)
    opt.onCommit?.(current.value, field)
  }
  events.on(list, 'mousedown', (e) => e.preventDefault())
  events.on(list, 'click', (e) => choose(Number(e.target.dataset.index)))
  events.on(field, 'focus', () => {
    field.select()
    show()
  })
  events.on(field, 'click', () => {
    if (!scope) show()
    field.select()
  })
  events.on(field, 'input', () => {
    if (opt.freeText) {
      current = { label: field.value, value: field.value }
      opt.onChange?.(field.value, field)
    }
    show(field.value)
  })
  events.on(field, 'blur', () => {
    if (scope && opt.freeText) opt.onCommit?.(field.value, field)
    close()
  })
  events.on(field, 'keydown', (e) => {
    if (e.isComposing) return
    if (e.key === 'Escape' && scope) {
      e.preventDefault()
      e.stopPropagation()
      close()
      field.blur()
    }
    if (e.key === 'Enter' && scope) {
      e.preventDefault()
      if (opt.freeText && !items.length) field.blur()
      else choose(index)
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!scope) show()
      else highlight(index + (e.key === 'ArrowDown' ? 1 : -1))
    }
  })
  events.on(host, 'click', (e) => {
    if (e.target === host) field.focus()
  })
  return host
}

export {
  bindToggle,
  button,
  input,
  textarea,
  select,
  toggle,
  paintRange,
  slider,
  segment,
  check,
  radioGroup,
  paintProgress,
  progress,
  bindNumber,
  numberInput,
  vectorInput,
  rangeSlider,
  tagInput,
  combobox,
}
export const row = (children, opt) => layout('rowLayout', children, opt)
export const stack = (children, opt) => layout('stack', children, opt)
export const panel = (children, opt) => layout('stack panelBox', children, opt)
