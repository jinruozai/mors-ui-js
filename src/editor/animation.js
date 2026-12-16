import { element, dragSession, bounded, svgNS } from '../core.js'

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
      const key = element('button')
      key.type = 'button'
      function update(next) {
        times[j] = bounded(
          snap(next),
          j ? times[j - 1] + step : 0,
          j + 1 < times.length ? times[j + 1] - step : duration,
        )
        times[j] = +times[j].toFixed(8)
        key.style.left = (100 * times[j]) / duration + '%'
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
    const path = document.createElementNS(svgNS, 'path')
    path.setAttribute('vector-effect', 'non-scaling-stroke')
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
      const mid = (a.x + b.x) * 50
      path.setAttribute(
        'd',
        'M' +
          a.x * 100 +
          ' ' +
          a.y * 100 +
          ' C' +
          mid +
          ' ' +
          a.y * 100 +
          ' ' +
          mid +
          ' ' +
          b.y * 100 +
          ' ' +
          b.x * 100 +
          ' ' +
          b.y * 100,
      )
    }
  }
  function setValue(id) {
    if (data.has(id)) {
      value = id
      paint()
    }
  }
  for (const n of data.values()) {
    const btn = (n.button = element('button'))
    btn.type = 'button'
    btn.textContent = n.label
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
