import { msg } from '../standard/locale.js'
import { element, dragSession, icon, bounded, svgNS } from '../core.js'
import { button } from '../standard/controls.js'

export function lensTabs({ label, items, value = items[0]?.value, onChange }) {
  if (!items.length) throw new RangeError('lensTabs requires items')
  const el = element('div', 'morsLens'),
    orb = element('span', 'morsLensOrb')
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', label)
  el.style.setProperty('--count', items.length)
  const buttons = items.map((item, i) => {
    const b = button({
      label: item.label,
      icon: item.icon,
      iconOnly: !!item.icon,
      tone: 'quiet',
      onClick: () => {
        setValue(item.value)
        onChange?.(value, b)
      },
    })
    b.addEventListener('keydown', (e) => {
      const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: items.length - 1 }[e.key]
      if (next === undefined) return
      e.preventDefault()
      const btn = buttons[(next + items.length) % items.length]
      btn.focus()
      btn.click()
    })
    return b
  })
  function setValue(next) {
    const index = items.findIndex((item) => item.value === next)
    if (index < 0) return
    value = next
    orb.style.transform = 'translateX(' + index * 100 + '%)'
    buttons.forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1
      b.setAttribute('aria-pressed', i === index)
    })
  }
  el.append(orb, ...buttons)
  setValue(items.some((item) => item.value === value) ? value : items[0].value)
  return Object.assign(el, { setValue, getValue: () => value })
}

export function joystick({ label = msg('joystick'), onChange, deadZone = 0.04 } = {}) {
  const el = element('div', 'morsStick'),
    thumb = element('span')
  el.tabIndex = 0
  el.setAttribute('role', 'group')
  el.setAttribute('aria-label', label)
  el.append(thumb)
  let held = false
  function setValue([dx, dy]) {
    const length = Math.hypot(dx, dy),
      factor = length < deadZone ? 0 : 1 / Math.max(1, length)
    const x = dx * factor,
      y = dy * factor
    thumb.style.transform = 'translate3d(' + x * 80 + '%,' + y * 80 + '%,0)'
    return [x, y]
  }
  function move(x, y) {
    onChange?.(setValue([x, y]))
  }
  function release() {
    held = false
    el.classList.remove('held')
    move(0, 0)
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.button || held || !e.isPrimary) return
    e.preventDefault()
    const box = el.getBoundingClientRect(),
      r = box.width * 0.29
    held = true
    el.classList.add('held')
    el.focus({ preventScroll: true })
    dragSession(el, e, {
      move: (event) =>
        move(
          (event.clientX - box.left - box.width / 2) / r,
          (event.clientY - box.top - box.height / 2) / r,
        ),
      end: release,
      cancel: release,
    })
  })
  const keys = new Set()
  function steer(e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || held) return
    e.preventDefault()
    if (e.type === 'keydown') keys.add(e.key)
    else keys.delete(e.key)
    move(keys.has('ArrowRight') - keys.has('ArrowLeft'), keys.has('ArrowDown') - keys.has('ArrowUp'))
  }
  el.addEventListener('keydown', steer)
  el.addEventListener('keyup', steer)
  el.addEventListener('blur', () => {
    if (keys.size) {
      keys.clear()
      release()
    }
  })
  return Object.assign(el, { setValue })
}

export function ability({ label, icon: glyph = 'star', cooldown = 1500, onUse }) {
  const el = button({ label, icon: glyph, iconOnly: true, tone: 'quiet' })
  el.classList.add('morsAbility')
  const ring = document.createElementNS(svgNS, 'svg'),
    arc = document.createElementNS(svgNS, 'circle')
  ring.setAttribute('viewBox', '0 0 64 64')
  ring.setAttribute('aria-hidden', 'true')
  for (const [k, v] of Object.entries({ cx: 32, cy: 32, r: 30, pathLength: 1 })) arc.setAttribute(k, v)
  ring.append(arc)
  el.append(ring)
  let animation
  function reset() {
    animation?.cancel()
    animation = null
    el.disabled = false
    el.removeAttribute('aria-busy')
  }
  el.addEventListener('click', () => {
    if (cooldown > 0) {
      el.disabled = true
      el.setAttribute('aria-busy', 'true')
      animation = arc.animate([{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], {
        duration: cooldown,
      })
      animation.onfinish = reset
    }
    onUse?.(el)
  })
  return Object.assign(el, { reset })
}
export function meter({ label, value = 100, max = 100, icon: glyph = 'star' }) {
  if (max <= 0) throw new RangeError('max must be positive')
  const el = element('div', 'morsStat'),
    fill = element('span'),
    out = element('output'),
    track = element('div')
  el.setAttribute('role', 'meter')
  el.setAttribute('aria-label', label)
  el.setAttribute('aria-valuemin', 0)
  el.setAttribute('aria-valuemax', max)
  track.append(fill)
  el.append(icon(glyph), track, out)
  function setValue(v) {
    const n = bounded(v, 0, max)
    el.setAttribute('aria-valuenow', n)
    out.textContent = n + ' / ' + max
    fill.style.transform = 'scaleX(' + n / max + ')'
  }
  setValue(value)
  return Object.assign(el, { setValue })
}
