import { msg } from '../standard/locale.js'
import { element, dragSession, bounded } from '../core.js'
import { button } from '../standard/controls.js'
import { toolbar } from '../standard/composition.js'

export function zoomAt(camera, zoom, x, y) {
  const ratio = zoom / camera.zoom
  return { x: x - (x - camera.x) * ratio, y: y - (y - camera.y) * ratio, zoom }
}

// Scene coordinates are relative to the centre of the viewport. HUD nodes stay outside the camera.
export function viewport({
  content,
  host = element('div'),
  label = msg('viewport'),
  minZoom = 0.5,
  maxZoom = 3,
  controls = true,
  onChange,
}) {
  if (!(minZoom > 0 && maxZoom >= minZoom)) throw new RangeError('Invalid viewport zoom range')
  const scope = new AbortController(),
    options = { signal: scope.signal }
  host.classList.add('morsViewport')
  host.setAttribute('role', 'group')
  host.setAttribute('aria-label', label)
  content.classList.add('morsViewportLayer')
  if (content.parentElement !== host) host.prepend(content)
  let camera = { x: 0, y: 0, zoom: 1 },
    stop,
    readout,
    less,
    more
  const getViewport = () => ({ ...camera })
  function setViewport(next, notify = false) {
    for (const key of ['x', 'y', 'zoom']) if (Number.isFinite(next[key])) camera[key] = next[key]
    camera.zoom = bounded(camera.zoom, minZoom, maxZoom)
    const { x, y, zoom } = camera
    content.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')'
    if (readout) {
      const text = Math.round(zoom * 100) + '%'
      if (text !== readout.textContent) readout.textContent = text
      less.disabled = zoom <= minZoom
      more.disabled = zoom >= maxZoom
    }
    if (notify) onChange?.(getViewport())
  }
  const reset = () => setViewport({ x: 0, y: 0, zoom: 1 }, true)
  function zoomBy(factor, px = 0, py = 0) {
    const z = bounded(camera.zoom * factor, minZoom, maxZoom)
    if (z !== camera.zoom) setViewport(zoomAt(camera, z, px, py), true)
  }
  let bar
  if (controls) {
    const tool = (label, icon, factor) =>
      button({
        label,
        icon,
        iconOnly: true,
        tone: 'quiet',
        size: 'compact',
        onClick: () => zoomBy(factor),
      })
    less = tool(msg('sceneOut'), 'minus', 1 / 1.2)
    more = tool(msg('sceneIn'), 'add', 1.2)
    readout = button({
      label: '100%',
      title: msg('resetView'),
      tone: 'quiet',
      size: 'compact',
      onClick: reset,
    })
    bar = toolbar([less, readout, more], { label: msg('viewZoom'), gap: 0 })
    bar.classList.add('morsViewportTools')
    ;(controls === true ? host : controls).append(bar)
  }
  const interactive = 'input,select,button,textarea,a,[data-viewport-control],[contenteditable=true]'
  host.addEventListener(
    'wheel',
    (e) => {
      if (stop || e.target.closest(interactive)) return
      e.preventDefault()
      const r = host.getBoundingClientRect()
      zoomBy(
        Math.exp(-e.deltaY * 0.002),
        e.clientX - r.left - r.width / 2,
        e.clientY - r.top - r.height / 2,
      )
    },
    { ...options, passive: false },
  )
  host.addEventListener(
    'pointerdown',
    (e) => {
      if (stop || !e.isPrimary || e.button > 1 || e.target.closest(interactive)) return
      const origin = getViewport()
      host.classList.add('moving')
      const finish = () => {
        stop = null
        host.classList.remove('moving')
      }
      stop = dragSession(host, e, {
        axis: 'xy',
        threshold: 2,
        move(m) {
          setViewport({ x: origin.x + m.clientX - e.clientX, y: origin.y + m.clientY - e.clientY }, true)
        },
        tap: finish,
        end: finish,
        cancel() {
          setViewport(origin, true)
          finish()
        },
      })
    },
    options,
  )
  setViewport(camera)
  return Object.assign(host, {
    getViewport,
    setViewport,
    zoomBy,
    reset,
    destroy() {
      stop?.()
      scope.abort()
      bar?.remove()
    },
  })
}
