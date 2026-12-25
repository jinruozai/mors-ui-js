import { msg } from '../standard/locale.js'
import { button } from '../standard/controls.js'
import { element, dragSession, bounded } from '../core.js'

// The detailed studio and compact editors share the same addressable controls.
export function keyframe({ label, time = 0, level = 0.5, selected, index }) {
  const key = element('button', 'morsKeyframe')
  key.type = 'button'
  key.setAttribute('aria-label', label)
  key.title = label
  if (index != null) key.dataset.key = index
  if (selected != null) key.setAttribute('aria-pressed', String(selected))
  function setPosition(t, y = level) {
    level = y
    key.style.left = t * 100 + '%'
    key.style.top = y * 100 + '%'
  }
  setPosition(time)
  return Object.assign(key, { setPosition })
}
export function clipList({ items, value, onChange }) {
  const el = element('div', 'morsClipList')
  function setValue(v) {
    value = v
    items.forEach((clip, i) => el.children[i]?.setAttribute('aria-pressed', clip.id === v))
  }
  function setItems(next) {
    items = next
    el.replaceChildren(
      ...items.map((clip) => {
        const name = element('span'),
          time = element('small')
        name.textContent = clip.label
        const item = button({
          content: name,
          label: clip.label,
          icon: clip.icon,
          size: 'compact',
          tone: 'quiet',
          onClick: () => {
            setValue(clip.id)
            onChange?.(clip.id)
          },
        })
        item.classList.add('clipItem')
        time.textContent = clip.duration.toFixed(2) + 's'
        item.style.setProperty('--tone', clip.color || 'var(--mors-accent)')
        item.append(time)
        return item
      }),
    )
    setValue(value)
  }
  setItems(items)
  return Object.assign(el, { setValue, setItems })
}
// All times are in seconds. Caller owns the clip and play clock.
export function timeline({
  duration,
  tracks,
  value = 0,
  step = 0.01,
  label = msg('timeline'),
  onChange,
  onKeyChange,
}) {
  if (!(duration > 0 && step > 0)) throw new RangeError('duration and step must be positive')
  const el = element('div', 'morsTimeline')
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', label)
  const playhead = element('input', 'morsRange compact')
  playhead.type = 'range'
  playhead.min = 0
  playhead.max = duration
  playhead.step = step
  playhead.setAttribute('aria-label', label)
  const clock = element('output')
  el.append(clock, playhead)

  function snap(time) {
    return bounded(+(Math.round(time / step) * step).toFixed(8), 0, duration)
  }
  function setValue(v) {
    value = snap(v)
    clock.textContent = value.toFixed(2) + ' s'
    playhead.value = value
    el.style.setProperty('--fill', (100 * value) / duration + '%')
  }
  function seek(v) {
    setValue(v)
    onChange?.(value)
  }
  playhead.addEventListener('input', () => seek(playhead.valueAsNumber))
  tracks.forEach((track, i) => {
    const title = element('span')
    title.textContent = track.label
    el.append(
      title,
      timelineTrack({
        ...track,
        duration,
        step,
        onSeek: seek,
        getTime: () => value,
        onCommit: (j, time, times) => onKeyChange?.(i, j, time, times),
      }),
    )
  })
  setValue(value)
  return Object.assign(el, { setValue, getValue: () => value })
}

// Embeds in a custom curve layer or provides a standalone track.
// Only the selected key moves during a gesture. The parent owns history.
export function timelineTrack(opt) {
  const { duration, step = 0.01, keys = [], host = element('div', 'morsTrack') } = opt
  if (!(duration > 0 && step > 0)) throw new RangeError('duration and step must be positive')
  const times = keys.slice()
  const clamp = (t) => bounded(+(Math.round(t / step) * step).toFixed(8), 0, duration)
  const label = (i, t) => opt.keyLabel?.(i, t) ?? opt.label + ' · ' + t + ' s'
  let cursor = 0
  function seek(t) {
    cursor = t
    if (!opt.onSeek) host.style.setProperty('--fill', (t / duration) * 100 + '%')
    opt.onSeek?.(t)
  }
  function paint(i, t) {
    times[i] = t
    const key = buttons[i]
    key.setPosition(t / duration)
    key.setAttribute('aria-label', (key.title = label(i, t)))
  }
  function change(i, t) {
    const lo = i ? times[i - 1] + step : 0,
      hi = i + 1 < times.length ? times[i + 1] - step : duration
    if (lo > hi) return
    t = +bounded(clamp(t), lo, hi).toFixed(8)
    if (t === times[i]) return
    paint(i, t)
    opt.onPreview?.(i, t)
    seek(t)
  }
  function select(i) {
    if (!opt.onSelect) {
      buttons[active]?.setAttribute('aria-pressed', 'false')
      active = i
      buttons[i]?.setAttribute('aria-pressed', 'true')
    }
    opt.onSelect?.(i)
  }
  function finish(i, start) {
    if (i >= 0 && start !== times[i]) opt.onCommit?.(i, times[i], times.slice(), start)
    opt.onEnd?.()
  }
  host.cancelDrag?.()
  host.querySelectorAll(':scope > .morsKeyframe').forEach((el) => el.remove())
  const buttons = times.map((t, i) =>
    keyframe({
      label: label(i, t),
      time: t / duration,
      index: i,
      selected: i === opt.selected,
      level: opt.levels?.[i],
    }),
  )
  host.append(...buttons)
  host.setAttribute('aria-label', opt.label)
  if (!host.hasAttribute('role')) host.setAttribute('role', 'group')
  let stop,
    active = opt.selected
  const index = (e) => buttons.indexOf(e.target.closest('.morsKeyframe'))
  host.onpointerdown = (e) => {
    if (opt.readOnly || e.button || !e.isPrimary || stop) return
    const i = index(e),
      start = times[i],
      origin = opt.getTime?.() ?? cursor,
      rect = host.getBoundingClientRect()
    if (!rect.width) return
    select(i)
    if (i >= 0) seek(start)
    const end = () => {
      stop = null
      finish(i, start)
    }
    stop = dragSession(buttons[i] ?? host, e, {
      threshold: i < 0 ? 0 : 2,
      tap: end,
      end,
      move(m) {
        if (i < 0) seek(clamp(((m.clientX - rect.left) * duration) / rect.width))
        else change(i, start + ((m.clientX - e.clientX) * duration) / rect.width)
      },
      cancel() {
        stop = null
        if (i >= 0 && times[i] !== start) {
          paint(i, start)
          opt.onPreview?.(i, start)
        }
        seek(origin)
        opt.onEnd?.()
      },
    })
  }
  host.ondblclick = (e) => {
    if (!opt.readOnly && index(e) < 0) opt.onInsert?.(cursor)
  }
  host.onkeydown = (e) => {
    const i = index(e)
    if (opt.readOnly || stop || i < 0 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    const start = times[i]
    select(i)
    change(i, start + (e.key === 'ArrowLeft' ? -1 : 1) * step * (e.shiftKey ? 10 : 1))
    finish(i, start)
  }
  host.onclick = (e) => {
    const i = index(e)
    if (!opt.readOnly && !e.detail && i >= 0) {
      select(i)
      seek(times[i])
      opt.onEnd?.()
    }
  }
  return Object.assign(host, { getKeys: () => times.slice(), cancelDrag: () => stop?.() })
}
