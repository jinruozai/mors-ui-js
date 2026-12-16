import { joystick, ability, meter, lensTabs } from '../src/game/index.js'
import { button, icon } from '../src/standard/index.js'

export function mountAdventure(root) {
  root.innerHTML = `
    <div class="questStatus"><h2>星屿巡游</h2></div>
    <div class="flight" aria-hidden="true"><div class="pilot">
      <svg viewBox="0 0 128 80">
        <defs><linearGradient id="feather" x2="0" y2="1"><stop stop-color="white"/><stop offset="1" stop-color="#96bcff"/></linearGradient>
        <path id="wing" d="M47 42C29 14 16 28 3 10Q1 26 16 34L7 31Q11 46 26 47L16 48Q28 63 47 51Z" fill="url(#feather)" stroke="#ececff" stroke-width="2"/></defs>
        <use href="#wing"/><use href="#wing" transform="translate(128) scale(-1 1)"/>
        <use class="avatar" href="#gem" width="64" height="64" x="32" y="4"/>
      </svg>
    </div></div>
    <div class="questTip" role="status"></div>`
  const field = root.querySelector('.flight')
  const pilot = field.querySelector('.pilot')
  const tip = root.querySelector('.questTip')
  const choices = [
    ['gem', '水晶'],
    ['moon', '月牙'],
    ['planet', '星球'],
  ]
  const skins = lensTabs({
    label: '飞行伙伴',
    items: choices.map(([value, label]) => ({ value, label, icon: value })),
    onChange: (value) => {
      pilot.querySelector('.avatar').setAttribute('href', '#' + value)
      if (!reduced.matches)
        pilot.animate(
          [
            { scale: '.7', opacity: 0.3 },
            { scale: 1, opacity: 1 },
          ],
          { duration: 340, easing: 'ease-out' },
        )
    },
  })
  const stars = [
    [18, 38],
    [39, 11],
    [79, 31],
    [89, 67],
    [54, 88],
  ].map(([x, y]) => {
    const node = icon('star')
    node.style.left = x + '%'
    node.style.top = y + '%'
    field.append(node)
    return { node, x, y }
  })
  const score = meter({ label: '已收集星光', value: 0, max: stars.length })
  root.querySelector('.questStatus').append(score)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let x = 50,
    y = 50,
    dx = 0,
    dy = 0,
    frame = 0,
    previous = 0,
    remaining
  function paint() {
    pilot.style.transform = 'translate3d(' + x + '%,' + y + '%,0)'
  }
  function collect(star) {
    remaining.delete(star)
    const node = star.node
    node.classList.add('taken')
    if (!reduced.matches) {
      node.animate(
        [
          { left: star.x + '%', top: star.y + '%', opacity: 1, scale: 1 },
          { left: x + '%', top: y + '%', opacity: 0, scale: 0.25 },
        ],
        { duration: 420, easing: 'ease-in' },
      )
      pilot
        .querySelector('svg')
        .animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 460 })
    }
    score.setValue(stars.length - remaining.size)
    if (!remaining.size) {
      tip.textContent = '星光已集齐'
      pull.hidden = true
      restart.hidden = false
      if (document.activeElement === document.body) restart.focus({ preventScroll: true })
    }
  }
  const distance = (star) => Math.hypot((x - star.x) * aspect, y - star.y)
  let aspect = 1
  new ResizeObserver(([{ contentRect: box }]) => {
    if (box.height) aspect = box.width / box.height
  }).observe(field)
  function fly(time) {
    frame = 0
    if (root.hidden || (!dx && !dy)) return
    const step = Math.min(48, time - previous) * 0.069
    previous = time
    x = Math.min(100, Math.max(0, x + (dx * step) / aspect))
    y = Math.min(100, Math.max(0, y + dy * step))
    paint()
    for (const star of remaining) if (distance(star) < 11) collect(star)
    frame = requestAnimationFrame(fly)
  }
  const stick = joystick({
    label: '移动飞行伙伴',
    onChange: (vector) => {
      dx = vector[0]
      dy = vector[1]
      if (!frame && (dx || dy)) {
        previous = performance.now()
        frame = requestAnimationFrame(fly)
      }
    },
  })
  const pull = ability({
    label: '吸引星光',
    icon: 'bolt',
    cooldown: 1100,
    onUse() {
      if (remaining.size) collect([...remaining].sort((a, b) => distance(a) - distance(b))[0])
    },
  })
  const restart = button({ label: '再玩一次', icon: 'reload', onClick: reset })
  function reset() {
    remaining = new Set(stars)
    for (const star of stars) star.node.classList.remove('taken')
    x = y = 50
    paint()
    score.setValue(0)
    restart.hidden = true
    pull.hidden = false
    pull.reset()
    tip.textContent = '摇杆移动 · 闪电吸引星光'
  }
  root.append(skins, stick, pull, restart)
  reset()
}
