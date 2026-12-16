import { button } from '../standard/controls.js'
import { element, dragSession, bounded, svgNS } from '../core.js'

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
export function stateNode({ label, content, x = 0, y = 0, selected = false }) {
  const el = element('button', 'morsStateNode')
  el.type = 'button'
  el.setAttribute('aria-label', label)
  el.setAttribute('aria-pressed', String(selected))
  el.style.left = x * 100 + '%'
  el.style.top = typeof y === 'number' ? y * 100 + '%' : y
  el.append(...(content || [label]))
  return el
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
  label = 'Timeline',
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
    const title = element('span'),
      rail = element('div', 'morsTrack')
    title.textContent = track.label
    el.append(title, rail)
    const times = track.keys.slice()
    rail.addEventListener('pointerdown', (e) => {
      if (e.target !== rail || e.button || !e.isPrimary) return
      const box = rail.getBoundingClientRect(),
        origin = value
      dragSession(rail, e, {
        move: (m) => seek(((m.clientX - box.left) / box.width) * duration),
        cancel: () => seek(origin),
      })
    })
    times.forEach((t, j) => {
      const key = keyframe({ label: track.label, time: t / duration, index: j })
      function update(next) {
        times[j] = bounded(
          snap(next),
          j ? times[j - 1] + step : 0,
          j + 1 < times.length ? times[j + 1] - step : duration,
        )
        times[j] = +times[j].toFixed(8)
        key.setPosition(times[j] / duration)
        key.setAttribute('aria-label', track.label + ' · ' + times[j] + ' s')
      }
      function commit() {
        onKeyChange?.(i, j, times[j], times.slice())
      }
      update(t)
      key.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
        e.preventDefault()
        update(times[j] + step * (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1))
        seek(times[j])
        commit()
      })
      key.addEventListener('click', (e) => {
        if (!e.detail) seek(times[j])
      })
      key.addEventListener('pointerdown', (e) => {
        if (e.button || !e.isPrimary) return
        const start = times[j],
          origin = value,
          width = rail.getBoundingClientRect().width
        dragSession(key, e, {
          threshold: 2,
          tap: () => seek(start),
          move: (event) => {
            update(start + ((event.clientX - e.clientX) / width) * duration)
            seek(times[j])
          },
          end: commit,
          cancel() {
            update(start)
            seek(origin)
          },
        })
      })
      rail.append(key)
    })
  })
  setValue(value)
  return Object.assign(el, { setValue, getValue: () => value })
}

// A persistent SVG group. Coordinates are in the parent SVG's user units.
export function transitionLink({ arrow = false, interactive = false } = {}) {
  const group = document.createElementNS(svgNS, 'g')
  function path(attrs) {
    const node = document.createElementNS(svgNS, 'path')
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value)
    group.append(node)
    return node
  }
  const line = path({ class: 'wire', fill: 'none', 'vector-effect': 'non-scaling-stroke' })
  const tip = arrow && path({ d: 'M-5 -5 5 0 -5 5Z', fill: 'currentColor', stroke: 'currentColor' })
  const hit = interactive && path({ stroke: 'transparent', 'stroke-width': 19, fill: 'none' })
  if (interactive) {
    group.setAttribute('role', 'button')
    group.setAttribute('tabindex', '0')
  }
  function setEndpoints(
    x,
    y,
    endX,
    endY,
    { bend = (endX - x) / 2, offset = 0, vertical = false, dashed = false } = {},
  ) {
    const dx = vertical ? offset : bend,
      dy = vertical ? bend : offset
    const cx = endX - (vertical ? -dx : dx),
      cy = endY - (vertical ? dy : -dy)
    const d = `M${x} ${y} C${x + dx} ${y + dy} ${cx} ${cy} ${endX} ${endY}`
    line.setAttribute('d', d)
    if (dashed) line.setAttribute('stroke-dasharray', '4 5')
    else line.removeAttribute('stroke-dasharray')
    if (hit) hit.setAttribute('d', d)
    if (tip) {
      const angle = (Math.atan2(endY + cy - y - (y + dy), endX + cx - x - (x + dx)) * 180) / Math.PI
      const tx = (x + endX + 3 * (x + dx + cx)) / 8,
        ty = (y + endY + 3 * (y + dy + cy)) / 8
      tip.setAttribute('transform', `translate(${tx} ${ty}) rotate(${angle})`)
    }
  }
  return Object.assign(group, { setEndpoints })
}

// Node centres use normalized coordinates. Keep links in the same coordinate space.
export function stateGraph({
  nodes,
  edges = [],
  value = nodes[0]?.id,
  onChange,
  onMove,
  label = 'State graph',
}) {
  const el = element('div', 'morsGraphBoard'),
    svg = document.createElementNS(svgNS, 'svg')
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', label)
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  el.append(svg)
  const data = new Map(nodes.map((n) => [n.id, { ...n }]))
  const wires = edges.map(([from, to]) => {
    const a = data.get(from),
      b = data.get(to)
    if (!a || !b) throw new RangeError('Unknown edge endpoint')
    const path = transitionLink()
    svg.append(path)
    return { a, b, path }
  })
  function paint() {
    for (const n of data.values()) {
      n.button.style.left = n.x * 100 + '%'
      n.button.style.top = n.y * 100 + '%'
      n.button.setAttribute('aria-pressed', n.id === value)
    }
    for (const { a, b, path } of wires) {
      path.setEndpoints(a.x * 100, a.y * 100, b.x * 100, b.y * 100)
    }
  }
  function setValue(id) {
    if (data.has(id)) {
      value = id
      paint()
    }
  }
  for (const n of data.values()) {
    const btn = (n.button = stateNode(n))
    el.append(btn)
    const select = () => {
      setValue(n.id)
      onChange?.(n.id)
    }
    function move(x, y, box) {
      const w = Math.min(0.5, btn.offsetWidth / 2 / box.width),
        h = Math.min(0.5, btn.offsetHeight / 2 / box.height)
      n.x = bounded(x, w, 1 - w)
      n.y = bounded(y, h, 1 - h)
      paint()
    }
    function commit() {
      onMove?.(n.id, { x: n.x, y: n.y })
    }
    btn.addEventListener('pointerdown', (e) => {
      if (e.button || !e.isPrimary) return
      const { x, y } = n,
        box = el.getBoundingClientRect()
      dragSession(btn, e, {
        axis: 'xy',
        threshold: 3,
        tap: select,
        move: (m) =>
          move(x + (m.clientX - e.clientX) / box.width, y + (m.clientY - e.clientY) / box.height, box),
        end: commit,
        cancel() {
          n.x = x
          n.y = y
          paint()
        },
      })
    })
    btn.addEventListener('click', (e) => {
      if (!e.detail) select()
    })
    btn.addEventListener('keydown', (e) => {
      const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
        e.key
      ]
      if (!delta) return
      e.preventDefault()
      move(n.x + 0.02 * delta[0], n.y + 0.02 * delta[1], el.getBoundingClientRect())
      commit()
    })
  }
  paint()
  return Object.assign(el, { setValue, getValue: () => value })
}
