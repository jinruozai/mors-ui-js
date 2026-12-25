import { msg } from '../standard/locale.js'
import { element, size, icon } from '../core.js'
export function slide(opt = {}) {
  const el = size(element('button', 'morsSlide' + (opt.tone === 'danger' ? ' danger' : '')), opt)
  el.type = 'button'
  const orb = element('span', 'morsOrb'),
    prompt = element('span', 'morsPrompt'),
    trail = element('span', 'morsTrail')
  const idle = opt.label || msg('slide')
  prompt.textContent = idle
  orb.append(icon(opt.icon || 'right'))
  el.append(trail, prompt, orb)
  let grab = null,
    ratio = 0,
    settled = false
  function update(next, travel) {
    ratio = Math.max(0, Math.min(1, next))
    el.style.setProperty('--pos', ratio)
    el.style.setProperty('--pull', ratio * travel + 'px')
  }
  function reset() {
    settled = false
    el.classList.remove('complete', 'dragging')
    update(0, 0)
    prompt.textContent = idle
    orb.replaceChildren(icon(opt.icon || 'right'))
  }
  function confirm() {
    if (settled) return
    settled = true
    el.classList.add('complete')
    el.style.setProperty('--pos', 1)
    prompt.textContent = opt.done || msg('done')
    orb.replaceChildren(icon('check'))
    setTimeout(reset, 1100)
    opt.onConfirm?.(el)
  }
  el.addEventListener('pointerdown', (event) => {
    if (event.button || settled || grab || el.disabled) return
    const bounds = orb.getBoundingClientRect()
    if (event.clientX > bounds.right + 8) return
    grab = {
      id: event.pointerId,
      x: event.clientX,
      travel: Math.max(1, el.clientWidth - orb.offsetWidth - 8),
    }
    el.setPointerCapture(grab.id)
    el.classList.add('dragging')
  })
  el.addEventListener('pointermove', (event) => {
    if (grab?.id === event.pointerId) update((event.clientX - grab.x) / grab.travel, grab.travel)
  })
  function finish(event) {
    if (grab?.id !== event.pointerId) return
    grab = null
    el.classList.remove('dragging')
    if (event.type === 'pointerup' && ratio >= 0.9) confirm()
    else update(0, 0)
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    el.addEventListener(type, finish)
  el.addEventListener('click', (event) => {
    if (!event.detail && !grab) confirm()
  })
  return el
}
