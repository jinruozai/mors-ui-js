import { msg } from './locale.js'
import { element, bounded, dragSession, cancelDrag } from '../core.js'
import { button, input, numberInput, segment } from './controls.js'
import { bindNative, editSession } from './edit.js'
import { popover } from './popover.js'

const byte = (n) => bounded(Math.round(n), 0, 255).toString(16).padStart(2, '0')
const unit = (n) => bounded(n, 0, 1)

// Keep hue through grey and saturation through black. Quantize only at the public value boundary.
function fromRGB([r, g, b, a = 255], previous) {
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min
  const sector = max === r ? g - b : max === g ? b - r : r - g
  const start = max === r ? 0 : max === g ? 2 : 4
  return {
    h: delta ? ((start + sector / delta + 6) % 6) * 60 : (previous?.h ?? 0),
    s: max ? delta / max : (previous?.s ?? 0),
    v: max / 255,
    a: a / 255,
  }
}
function rgb({ h, s, v }) {
  const channel = (offset) => {
    const t = (offset + h / 60) % 6
    return Math.round(255 * v * (1 - s * unit(Math.min(t, 4 - t))))
  }
  return [channel(5), channel(3), channel(1)]
}
function parse(value, scale, previous) {
  if (Array.isArray(value)) value = '#' + value.map((v) => byte((v * 255) / scale)).join('')
  if (typeof value === 'number') {
    const argb = (value >>> 0).toString(16).padStart(8, '0')
    value = '#' + argb.slice(2) + argb.slice(0, 2)
  }
  if (!/^#[\da-f]{6}([\da-f]{2})?$/i.test(value)) return null
  return fromRGB(
    value
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16)),
    previous,
  )
}

export function colorInput(opt = {}) {
  const {
    label = msg('color'),
    alpha = false,
    valueKind = 'hex',
    valueScale = 255,
    disabled = false,
    inline = false,
  } = opt
  const el = element('div', 'morsColor')
  const trigger = element('button', 'morsPaint')
  trigger.type = 'button'
  trigger.disabled = disabled
  trigger.setAttribute('aria-label', label)
  trigger.setAttribute('aria-haspopup', 'dialog')
  trigger.setAttribute('aria-expanded', 'false')
  let state = parse(opt.value, valueScale) ?? parse('#b5a7ff', 255)
  let popup,
    panel,
    destroyed = false
  const saved = (opt.favorites ?? []).filter((c) => parse(c, 255)).map((c) => c.toLowerCase())
  const field = hexField(label + ' HEX')
  const edit = editSession(opt, field)
  let initial

  function hex() {
    return '#' + rgb(state).map(byte).join('') + (alpha ? byte(state.a * 255) : '')
  }
  function read() {
    const value = hex()
    if (valueKind === 'vector')
      return value
        .slice(1)
        .match(/../g)
        .map((x) => (parseInt(x, 16) * valueScale) / 255)
    if (valueKind === 'argb') return parseInt((alpha ? value.slice(7) : 'ff') + value.slice(1, 7), 16)
    return value
  }
  function paint() {
    const color = hex()
    trigger.style.setProperty('--paint', color)
    field.setValue(color.toUpperCase())
    panel?.paint(color)
  }
  function setValue(value) {
    const next = parse(value, valueScale, state)
    if (!next || destroyed) return
    state = next
    paint()
  }
  function update(next, source = 'input') {
    if (destroyed) return
    if (!edit.active) {
      initial = state
      edit.begin(source, read())
    }
    state = next
    paint()
    edit.update(read())
  }
  function commit() {
    edit.commit(read())
  }
  function rollback() {
    if (!edit.active) return
    state = initial
    paint()
    edit.cancel()
  }
  function apply(next) {
    if (!next || destroyed) {
      paint()
      return
    }
    update(next)
    commit()
  }
  function hexField(name) {
    const node = input({ label: name, size: 'compact', disabled })
    node.classList.add('morsHex')
    node.spellcheck = false
    node.autocomplete = 'off'
    node.maxLength = alpha ? 9 : 7
    node.onchange = () => {
      if (node.value.toLowerCase() === hex()) return
      const raw = node.value.trim().replace(/^#/, '')
      const text = raw.length === 3 ? raw.replace(/./g, '$&$&') : raw
      const next = parse('#' + text, 255, state)
      if (next && text.length === 6) next.a = state.a
      apply(next)
    }
    node.onkeydown = (e) => {
      if (e.isComposing) return
      if (e.key === 'Escape' && node.value !== hex().toUpperCase()) {
        e.preventDefault()
        e.stopPropagation()
        node.value = hex().toUpperCase()
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        node.blur()
      }
    }
    return node
  }

  function buildPanel() {
    const box = element('div', 'morsPalette')
    box.inert = disabled
    const sv = element('div', 'morsSpectrum'),
      dot = element('i')
    sv.tabIndex = 0
    sv.setAttribute('role', 'group')
    sv.setAttribute('aria-label', msg('spectrum'))
    sv.append(dot)
    sv.onpointerdown = (e) => {
      if (e.button || !e.isPrimary) return
      e.preventDefault()
      sv.focus({ preventScroll: true })
      const rect = sv.getBoundingClientRect()
      dragSession(sv, e, {
        axis: 'xy',
        move: (m) =>
          update(
            {
              ...state,
              s: unit((m.clientX - rect.left) / rect.width),
              v: unit(1 - (m.clientY - rect.top) / rect.height),
            },
            'drag',
          ),
        end: commit,
        cancel: rollback,
      })
    }
    sv.onkeydown = (e) => {
      const d = e.shiftKey ? 0.1 : 0.01
      const delta = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[
        e.key
      ]
      if (!delta) return
      e.preventDefault()
      apply({ ...state, s: unit(state.s + delta[0]), v: unit(state.v + delta[1]) })
    }
    function track(key, title, max) {
      const node = input({ type: 'range', label: title, min: 0, max, step: 1 })
      node.className = 'morsHueTrack' + (key === 'a' ? ' morsAlphaTrack' : '')
      const control = bindNative(
        node,
        {
          onChange: (n, _, event) => {
            if (event.phase === 'cancel') rollback()
            else update({ ...state, [key]: key === 'a' ? n / 255 : n }, 'range')
          },
          onCommit: commit,
        },
        () => node.valueAsNumber,
        (n) => {
          node.value = n
        },
      )
      return Object.assign(node, control)
    }
    const hue = track('h', msg('hue'), 360),
      opacity = alpha ? track('a', msg('opacity'), 255) : null
    const row = element('div', 'morsPaletteValues'),
      favorites = element('div', 'morsFavorites')
    const preview = element('span', 'morsPaint'),
      text = hexField(msg('hex'))
    const mode = segment({
      label: msg('colorMode'),
      options: ['HEX', 'RGB', 'HSL'],
      value: 'HEX',
      onChange: showMode,
    })
    const action = (label, icon, onClick) =>
      button({ label, title: label, icon, iconOnly: true, tone: 'quiet', size: 'compact', onClick })
    const add = action(msg('favorite'), 'add', () => {
      const color = hex()
      if (saved.includes(color)) return
      saved.push(color)
      save()
    })
    let sampling
    const pipette = action(msg('sample'), 'pipette', async () => {
      if (sampling) return
      sampling = new AbortController()
      try {
        const { sRGBHex } = await new window.EyeDropper().open({ signal: sampling.signal })
        if (!sampling.signal.aborted) apply({ ...parse(sRGBHex, 255, state), a: state.a })
      } catch (e) {
        if (e.name !== 'AbortError') pipette.title = msg('sampleError')
      } finally {
        sampling = null
      }
    })
    function save() {
      renderFavorites()
      opt.onFavoritesChange?.(saved.slice())
    }
    function renderFavorites() {
      favorites.replaceChildren()
      favorites.hidden = !saved.length
      if (!saved.length) return
      const title = element('div')
      title.textContent = msg('favorites')
      favorites.append(title)
      for (const color of saved) {
        const item = element('button', 'morsPaint')
        item.type = 'button'
        item.setAttribute('aria-label', color)
        item.title = color + msg('removeTip')
        item.style.setProperty('--paint', color)
        item.onclick = () => apply(parse(color, 255, state))
        const remove = (e) => {
          e.preventDefault()
          saved.splice(saved.indexOf(color), 1)
          save()
          mode.querySelector('[aria-pressed=true]').focus()
        }
        item.oncontextmenu = remove
        item.onkeydown = (e) => {
          if (e.key === 'Delete' || e.key === 'Backspace') remove(e)
        }
        favorites.append(item)
      }
      highlight(hex())
    }
    function highlight(color) {
      for (let i = 0; i < saved.length; i++) {
        const item = favorites.children[i + 1]
        const selected = String(saved[i] === color)
        if (item.getAttribute('aria-pressed') !== selected) item.setAttribute('aria-pressed', selected)
      }
    }
    let channels = []
    function values() {
      const { h, s, v, a } = state
      const l = v * (1 - s / 2)
      const result =
        mode.getValue() === 'RGB'
          ? rgb(state)
          : [h, l === 0 || l === 1 ? 0 : (100 * (v - l)) / Math.min(l, 1 - l), 100 * l]
      if (alpha) result.push(a)
      return result
    }
    const displayValues = () => values().map((v, i) => (i === 3 ? Number(v.toFixed(2)) : Math.round(v)))
    function channelChange(i, n, event) {
      if (event.phase === 'cancel') {
        rollback()
        return
      }
      if (i === 3) {
        update({ ...state, a: n }, event.source)
        return
      }
      const next = values()
      next[i] = n
      if (mode.getValue() === 'RGB') {
        update({ ...fromRGB(next.slice(0, 3), state), a: state.a }, event.source)
      } else {
        const [h, s, light] = next,
          l = light / 100,
          v = l + (s / 100) * Math.min(l, 1 - l)
        update({ ...state, h, s: v ? 2 * (1 - l / v) : state.s, v }, event.source)
      }
    }
    function showMode(key) {
      channels.forEach((c) => c.destroy())
      channels = []
      row.replaceChildren()
      if (key === 'HEX') {
        row.append(preview, text)
        if (window.EyeDropper) row.append(pipette)
        row.append(add)
      } else {
        channels = displayValues().map((value, i) => {
          const label = key[i] ?? 'A'
          const field = numberInput({
            label,
            size: 'compact',
            min: 0,
            max: i === 3 ? 1 : key === 'RGB' ? 255 : i === 0 ? 360 : 100,
            step: i === 3 ? 0.01 : 1,
            precision: i === 3 ? 2 : 0,
            value,
            onChange: (n, _, e) => channelChange(i, n, e),
            onCommit: commit,
          })
          const group = element('label')
          group.append(label, field)
          row.append(group)
          return field
        })
      }
      sync(hex())
    }
    function sync(color) {
      sv.style.setProperty('--hue', state.h)
      dot.style.left = state.s * 100 + '%'
      dot.style.top = (1 - state.v) * 100 + '%'
      hue.setValue(state.h)
      if (opacity) {
        opacity.setValue(Math.round(state.a * 255))
        opacity.style.setProperty('--opaque', color.slice(0, 7))
      }
      preview.style.setProperty('--paint', color)
      text.setValue(color.toUpperCase())
      if (channels.length)
        displayValues().forEach((v, i) => {
          if (!channels[i].contains(document.activeElement)) channels[i].setValue(v)
        })
      highlight(color)
    }
    box.append(sv, hue)
    if (opacity) box.append(opacity)
    box.append(mode, row, favorites)
    renderFavorites()
    showMode('HEX')
    function cancel() {
      text.cancelEdit()
      cancelDrag(sv)
      hue.cancelEdit()
      opacity?.cancelEdit()
      channels.forEach((c) => c.cancelEdit())
      rollback()
    }
    return {
      box,
      paint: sync,
      cancel,
      destroy() {
        sampling?.abort()
        cancel()
        text.destroy()
        hue.destroy()
        opacity?.destroy()
        channels.forEach((c) => c.destroy())
      },
    }
  }
  function close() {
    const old = panel
    panel = popup = null
    trigger.setAttribute('aria-expanded', 'false')
    old.destroy()
  }
  trigger.onclick = () => {
    if (popup) {
      popup.close()
      return
    }
    panel = buildPanel()
    popup = popover({ anchor: trigger, content: panel.box, label, onClose: close })
    if (!panel) {
      popup = null
      return
    }
    popup.classList.add('morsPaletteFloat')
    popup.reposition()
    trigger.setAttribute('aria-expanded', 'true')
  }
  if (inline) {
    panel = buildPanel()
    el.append(panel.box)
  } else el.append(trigger, field)
  paint()
  function cancelEdit() {
    field.cancelEdit()
    panel?.cancel()
    popup?.close(false)
    paint()
  }
  function destroy() {
    if (destroyed) return
    destroyed = true
    if (popup) popup.close(false)
    else panel?.destroy()
    trigger.onclick = null
    field.onchange = field.onkeydown = null
    field.destroy()
    el.inert = true
  }
  return Object.assign(el, { setValue, getValue: read, cancelEdit, destroy })
}
