import * as standard from '../src/standard/index.js'
import * as game from '../src/game/index.js'
import * as editorComponents from '../src/editor/index.js'
const MorsUI = { ...standard, ...game, ...editorComponents }
;(() => {
  const $ = (s) => document.querySelector(s),
    root = document.documentElement
  const controlTemplates = new Map(
    Array.from(document.querySelectorAll('template[data-control-template]'), (t) => [
      t.dataset.controlTemplate,
      t,
    ]),
  )
  for (const slot of document.querySelectorAll('[data-control]')) {
    const part = controlTemplates.get(slot.dataset.control).content.cloneNode(true)
    if (!slot.closest('#editor')) {
      for (const el of part.querySelectorAll('[id]')) el.removeAttribute('id')
    }
    if (slot.dataset.control === 'search') {
      const input = part.querySelector('input')
      input.id = slot.dataset.id
      input.placeholder = slot.dataset.label
      input.setAttribute('aria-label', slot.dataset.label)
    }
    slot.replaceWith(part)
  }
  const { bindToggle } = MorsUI
  function bindSearch(input, filter) {
    input.addEventListener('input', () => filter(input.value.trim().toLowerCase()))
  }

  // A decorative skin for the gallery's standard toggle.
  const soundSwitch = MorsUI.toggle({ label: '环境音效' })
  soundSwitch.classList.add('switchRow')
  const switchInput = soundSwitch.querySelector('input')
  const skin = $('#sw')
  skin.append(switchInput)
  soundSwitch.append(skin)
  $('#swSlot').replaceWith(soundSwitch)
  /* soft glow: blurred copy of each rim on its own layer */
  document.querySelectorAll('.rim').forEach((r) => {
    const h = document.createElement('span')
    h.className = 'halo'
    h.appendChild(r.cloneNode())
    r.before(h)
  })
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v)
  const rub = (v, a, b, l) =>
    v < a ? a - l * (1 - 1 / ((a - v) / l + 1)) : v > b ? b + l * (1 - 1 / ((v - b) / l + 1)) : v
  const f2 = (n) => n.toFixed(2),
    f3 = (n) => n.toFixed(3),
    now = () => performance.now()
  const mk = (x, k, z) => {
    if (reduce) {
      k *= 2.5
      z = Math.max(z, 1)
    }
    return { x, v: 0, t: x, k, c: 2 * Math.sqrt(k) * z }
  }
  const sp = (s, dt, e) => {
    const n = Math.max(1, Math.ceil(dt / 0.004)),
      h = dt / n
    for (let i = 0; i < n; i++) {
      s.v += (-s.k * (s.x - s.t) - s.c * s.v) * h
      s.x += s.v * h
    }
    if (Math.abs(s.x - s.t) < e && Math.abs(s.v) < e * 20) {
      s.x = s.t
      s.v = 0
      return false
    }
    return true
  }

  /* single rAF loop; sleeps when nothing moves */
  const sys = new Set()
  let raf = 0,
    last = 0,
    fr = 0,
    acc = 0
  const hd = $('#hd'),
    ht = $('#hud')
  function wake(s) {
    sys.add(s)
    if (!raf && !document.hidden) {
      last = now()
      raf = requestAnimationFrame(tick)
      hd.classList.add('live')
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf)
      raf = 0
    } else if (sys.size) wake(sys.values().next().value)
    for (const p of AP.list) p.update()
  })
  function tick(t) {
    const raw = Math.max(0, (t - last) / 1000)
    last = t
    const dt = Math.min(raw, 1 / 30)
    for (const s of sys) {
      if (!s.step(dt)) sys.delete(s)
    }
    fr++
    acc += raw
    if (acc >= 0.5) {
      ht.textContent = Math.round(fr / acc) + ' FPS · ' + sys.size + ' LIVE'
      fr = 0
      acc = 0
    }
    if (sys.size) raf = requestAnimationFrame(tick)
    else {
      raf = 0
      fr = 0
      acc = 0
      hd.classList.remove('live')
      ht.textContent = 'IDLE · 0 RAF'
    }
  }

  function reactive(host) {
    const shine = document.createElement('span')
    shine.className = 'gleam'
    shine.setAttribute('aria-hidden', 'true')
    if (!host.hasAttribute('data-clear')) host.append(shine)
    let left = 0,
      position = 0,
      frame = 0,
      ratio = 1
    function follow(event) {
      if (!shine.isConnected || !host.classList.contains('hot')) return
      position = (event.clientX - left) * ratio
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0
          shine.style.setProperty('--spot', position + 'px')
        })
    }
    host.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'touch' || host.matches(':disabled')) return
      const bounds = host.getBoundingClientRect()
      left = bounds.left
      ratio = host.offsetWidth / bounds.width
      host.classList.add('hot')
      follow(event)
    })
    host.addEventListener('pointermove', follow, { passive: true })
    host.addEventListener('pointerleave', () => host.classList.remove('hot', 'pushed'))
    host.addEventListener('pointerdown', (event) => {
      if (!event.button && !host.matches(':disabled')) host.classList.add('pushed')
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      host.addEventListener(type, () => host.classList.remove('pushed'))
    host.classList.add('react')
  }
  document.querySelectorAll('.sw,.tabs,[data-react]').forEach((host) => {
    if (
      host.matches('.sw,.tabs,.primary,.like,.tile,.skill,.secondary:not([aria-expanded]),.tools button')
    ) {
      reactive(host)
      return
    }
    host.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch' && !host.disabled) host.classList.add('hot')
    })
    host.addEventListener('pointerleave', () => host.classList.remove('hot'))
  })

  const AP = { on: !reduce, covered: false, list: [] }
  function pilot(host, delay, repeat, run, resume) {
    const cell = host.closest('.cell')
    const p = {
      vis: false,
      free: false,
      hover: false,
      held: false,
      keyboard: false,
      timer: 0,
      until: 0,
      update,
    }
    function schedule(ms) {
      p.timer = setTimeout(() => {
        p.timer = 0
        if (!p.free || document.hidden || cell.hidden || !AP.on) return
        run()
        if (repeat) schedule(repeat)
      }, ms)
    }
    function update() {
      clearTimeout(p.timer)
      p.timer = 0
      p.free = false
      if (
        AP.covered ||
        document.hidden ||
        !AP.on ||
        !p.vis ||
        cell.hidden ||
        p.hover ||
        p.held ||
        p.keyboard
      )
        return
      const wait = p.until - now()
      if (wait > 0) {
        p.timer = setTimeout(update, Math.ceil(wait))
        return
      }
      p.free = true
      if (!resume?.()) schedule(delay)
    }
    function defer(ms) {
      p.until = Math.max(p.until, now() + ms)
      update()
    }
    host.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') {
        p.hover = true
        update()
      }
    })
    host.addEventListener('pointerleave', () => {
      p.hover = false
      defer(900)
    })
    host.addEventListener('pointerdown', () => {
      p.held = true
      update()
    })
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      host.addEventListener(type, () => {
        p.held = false
        defer(3000)
      })
    host.addEventListener('keydown', () => {
      p.keyboard = true
      update()
    })
    host.addEventListener('focusin', (event) => {
      p.keyboard = event.target.matches(':focus-visible')
      update()
    })
    host.addEventListener('focusout', () => {
      p.keyboard = false
      defer(900)
    })
    cell._p = p
    AP.list.push(p)
    return {
      schedule: (ms) => {
        if (p.free) schedule(ms)
      },
    }
  }

  /* ---------- 01 Liquid Switch ---------- */
  {
    const el = $('#sw'),
      knob = el.querySelector('.knob'),
      fill = el.querySelector('.fill'),
      lines = el.querySelector('.lines')
    const P = mk(0, 190, 0.58),
      Pr = mk(0, 420, 0.8),
      X0 = 4,
      W = 32
    let on = false,
      drag = null,
      mute = 0
    function render() {
      const x = X0 + P.x * W,
        vx = P.v * W,
        st = Math.min(Math.abs(vx) / 800, 0.23),
        pr = Pr.x
      const sx = 1 + st + pr * 0.1,
        sy = 1 - st * 0.5 + pr * 0.03
      knob.style.transform = `translate3d(${f2(x)}px,0,0) scale(${f3(sx)},${f3(sy)})`
      fill.style.opacity = f3(cl(P.x, 0, 1))
      const dir = vx >= 0 ? 1 : -1,
        lx = dir > 0 ? x + 12 - 12 * sx - 9 : x + 12 + 12 * sx + 1
      lines.style.opacity = f3(cl((st - 0.06) * 4, 0, 0.85))
      lines.style.transform = `translate3d(${f2(lx)}px,0,0) scaleX(${dir})`
    }
    const S = {
      step(dt) {
        const a = sp(P, dt, 0.0008),
          b = sp(Pr, dt, 0.001)
        render()
        return a || b
      },
    }
    function set(v) {
      on = v
      P.t = v ? 1 : 0
      soundSwitch.setValue(v)
      wake(S)
    }
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return
      mute = 0
      el.setPointerCapture(e.pointerId)
      drag = { x0: e.clientX, p0: P.t, width: (el.getBoundingClientRect().width * W) / 64, moved: false }
      Pr.t = 1
      wake(S)
    })
    el.addEventListener('pointermove', (e) => {
      if (!drag) return
      const dx = e.clientX - drag.x0
      if (!drag.moved && Math.abs(dx) > 4) drag.moved = true
      if (drag.moved) {
        P.t = rub(drag.p0 + dx / drag.width, 0, 1, 0.12)
        wake(S)
      }
    })
    el.addEventListener('pointerup', () => {
      if (!drag) return
      Pr.t = 0
      if (drag.moved) {
        mute = now() + 350
        set(P.t > 0.5)
      }
      drag = null
      wake(S)
    })
    el.addEventListener('pointercancel', () => {
      if (!drag) return
      drag = null
      Pr.t = 0
      P.t = on ? 1 : 0
      wake(S)
    })
    el.addEventListener('click', (event) => {
      if (event.detail && now() < mute) {
        event.preventDefault()
        mute = 0
      }
    })
    switchInput.addEventListener('change', () => set(switchInput.checked))
    pilot(el, 900, 2400, () => {
      Pr.v += 10
      set(!on)
    })
    render()
  }

  /* ---------- 02 Lens Tabs ---------- */
  {
    const el = $('#tabs'),
      lens = el.querySelector('.lens'),
      mrow = el.querySelector('.mag .row'),
      btns = [...el.querySelectorAll('.row.base button')],
      val = $('#tbv')
    const N = ['地图', '背包', '成就'],
      M = 1.06
    const X = mk(1, 225, 0.82),
      Pr = mk(0, 380, 0.75)
    let idx = 1,
      drag = null,
      rect = null
    function render() {
      const center = f3(cl(X.x, -0.08, 2.08) + 0.5)
      const stretch = Math.min(Math.abs(X.v) / 52, 0.09),
        press = cl(Pr.x, 0, 1)
      lens.style.transform =
        'translate3d(calc(var(--slot) * ' +
        center +
        ' - 50%),0,0) scale(' +
        f3(1 + stretch + press * 0.02) +
        ',' +
        f3(1 - stretch * 0.45 - press * 0.035) +
        ')'
      mrow.style.transform = 'scale(' + M + ') translate3d(calc(var(--slot) * -' + center + '),-50%,0)'
    }
    const S = {
      step(dt) {
        const a = sp(X, dt, 0.0006),
          b = sp(Pr, dt, 0.001)
        render()
        return a || b
      },
    }
    function select(i) {
      idx = i
      X.t = i
      btns.forEach((b, j) => {
        b.setAttribute('aria-selected', j === i)
        b.tabIndex = j === i ? 0 : -1
      })
      val.textContent = N[i]
      wake(S)
    }
    el.addEventListener('pointermove', (event) => {
      if (drag || reduce || event.pointerType !== 'mouse') return
      const bounds = el.getBoundingClientRect()
      X.t = idx + cl((tabPosition(event, bounds) - idx) * 0.035, -0.05, 0.05)
      wake(S)
    })
    el.addEventListener('pointerleave', () => {
      if (!drag) {
        X.t = idx
        wake(S)
      }
    })
    const tabPosition = (event, bounds) =>
      ((event.clientX - bounds.left) * btns.length) / bounds.width - 0.5
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return
      rect = el.getBoundingClientRect()
      drag = { x0: e.clientX, moved: false }
      el.setPointerCapture(e.pointerId)
      Pr.t = 1
      wake(S)
    })
    el.addEventListener('pointermove', (e) => {
      if (!drag) return
      if (!drag.moved && Math.abs(e.clientX - drag.x0) > 4) drag.moved = true
      if (drag.moved) {
        X.t = rub(tabPosition(e, rect), 0, btns.length - 1, 0.08)
        wake(S)
      }
    })
    el.addEventListener('pointerup', (e) => {
      if (!drag) return
      const position = drag.moved ? X.t : tabPosition(e, rect)
      drag = null
      Pr.t = 0
      select(cl(Math.round(position), 0, btns.length - 1))
    })
    el.addEventListener('pointercancel', () => {
      if (!drag) return
      drag = null
      Pr.t = 0
      select(idx)
    })
    btns.forEach((b, j) =>
      b.addEventListener('click', (e) => {
        if (e.detail === 0) select(j)
      }),
    )
    el.addEventListener('keydown', (e) => {
      let i = idx
      switch (e.key) {
        case 'ArrowRight':
          i = Math.min(2, idx + 1)
          break
        case 'ArrowLeft':
          i = Math.max(0, idx - 1)
          break
        case 'Home':
          i = 0
          break
        case 'End':
          i = 2
          break
        default:
          return
      }
      e.preventDefault()
      select(i)
      btns[i].focus()
    })
    const seq = [2, 1, 0, 1]
    let si = 0
    pilot(
      el,
      1400,
      2000,
      () => {
        Pr.v += 7
        select(seq[si])
        si = (si + 1) % 4
      },
      () => {
        si = idx === 1 ? 0 : idx === 0 ? 3 : 1
      },
    )
    render()
  }

  const all = (selector) => Array.from(document.querySelectorAll(selector))
  const listen = (selector, handler) => $(selector).addEventListener('click', handler)
  const pressed = (element) => element.getAttribute('aria-pressed') === 'true'
  function choose(items, index) {
    items.forEach((item, position) => item.setAttribute('aria-pressed', position === index))
  }
  function pop(element) {
    if (!reduce)
      element.animate(
        [
          { scale: '1' },
          { scale: '1.22', offset: 0.38 },
          { scale: '.95', offset: 0.74 },
          { scale: '1' },
        ],
        { duration: 460, easing: 'ease-out' },
      )
  }
  let toastTimer
  function toast(message) {
    const notice = $('#notice')
    notice.querySelector('span').textContent = message
    notice.classList.add('shown')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => notice.classList.remove('shown'), 2200)
  }
  let studioPreview = () => {}
  const categories = all('.filter')
  {
    const ui = MorsUI
    const attach = (id, node) => $('#' + id).prepend(node)
    const exposure = ui.numberInput({
      label: '曝光',
      value: 1.25,
      min: -5,
      max: 5,
      step: 0.01,
      precision: 3,
      suffix: 'EV',
    })
    const line = document.createElement('div')
    line.className = 'morsDemoRow'
    line.append('曝光', exposure)
    attach('scrubDemo', line)
    attach(
      'vectorDemo',
      ui.vectorInput({
        value: [1, 1.5, 2],
        label: '缩放',
        size: 'compact',
        step: 0.01,
        precision: 2,
        linked: true,
        min: 0,
        max: 10,
      }),
    )
    attach('rangeDemo', ui.rangeSlider({ label: '距离', value: [20, 78], unit: ' m' }))
    attach(
      'comboDemo',
      ui.combobox({
        label: '节点类型',
        options: [
          'Node2D',
          'Sprite2D',
          'AnimatedSprite2D',
          'Camera2D',
          'CharacterBody2D',
          'AnimationPlayer',
          'AnimationTree',
          'CanvasLayer',
        ],
        value: 'Sprite2D',
      }),
    )
    attach(
      'tagDemo',
      ui.tagInput({ label: '分组', value: ['Player', 'NPC'], placeholder: '添加标签', max: 12 }),
    )
    attach('gradientDemo', ui.gradientInput())
    attach('curveDemo', ui.curveInput({ value: [0.34, 0.06, 0.58, 0.92] }))
    attach('anchorDemo', ui.anchorPicker())
  }
  const gallery = all('.cell')
  const findKit = $('#findKit'),
    editor = $('#editor'),
    motion = $('#motion')
  const labelsForSearch = gallery.map((cell) =>
    (
      cell.dataset.set +
      (cell.dataset.search || '') +
      cell.querySelector('.caption').textContent
    ).toLowerCase(),
  )
  const editorNames = [
    '场景树 SceneTree',
    '文件管理器 文件系统 FileSystem',
    '检查器 Inspector',
    '日志 输出台 Log Output',
  ]
  const motionNames = ['动画编辑器 AnimationPlayer 时间轴', '动画树 AnimationTree 状态机']
  function showKit(index) {
    choose(categories, index)
    const term = findKit.value.trim().toLowerCase()
    const current = categories[index].textContent
    let count = 0
    gallery.forEach((cell, i) => {
      cell.hidden = (!!index && cell.dataset.set !== current) || !labelsForSearch[i].includes(term)
      if (!cell.hidden) count++
    })
    const match = (name, entries) =>
      index && current !== name
        ? 0
        : entries.filter((label) => (name + label).toLowerCase().includes(term)).length
    const editorCount = match('编辑器', editorNames),
      motionCount = match('动画', motionNames)
    editor.hidden = !editorCount
    motion.hidden = !motionCount
    const dedicated = current === '动画' || (!!term && motionCount && !count && !editorCount)
    document.body.classList.toggle('inMotion', !!dedicated)
    const total = count + editorCount + motionCount
    $('#partContext').hidden = current !== '编辑器基础'
    if (!$('#keyPreview').closest('.cell').hidden) studioPreview()
    $('#total').textContent = total
    $('#noKit').hidden = total !== 0
    for (const trigger of all('.stage [aria-expanded=true][aria-controls]')) {
      if (trigger.closest('.drop') && trigger.closest('.cell').hidden) {
        trigger.setAttribute('aria-expanded', 'false')
        document.getElementById(trigger.getAttribute('aria-controls')).hidden = true
      }
    }
  }
  categories.forEach((button, index) =>
    button.addEventListener('click', () => {
      findKit.value = ''
      showKit(index)
    }),
  )
  findKit.addEventListener('input', () => {
    showKit(0)
    if (!motion.hidden && findKit.value.trim()) {
      const term = findKit.value.toLowerCase().trim()
      const [timeline, tree] = motionNames.map((label) => label.toLowerCase().includes(term))
      if (timeline !== tree) $(tree ? '#toTree' : '#toTime').click()
    }
  })
  document.addEventListener('keydown', (event) => {
    if (
      event.key === '/' &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.target.closest('input,textarea,select,[contenteditable]') &&
      !document.querySelector('dialog[open]')
    ) {
      event.preventDefault()
      findKit.focus()
      findKit.select()
    }
  })
  function goKit(name) {
    categories.find((button) => button.textContent === name).click()
    window.scrollTo(0, 0)
  }
  listen('#toScene', () => goKit('编辑器'))
  listen('#toAnimation', () => goKit('动画'))
  listen('#reset', () => location.reload())
  {
    const notes = $('.multiline textarea'),
      dialog = $('#noteDialog')
    const sizes = all('.btnSizes button')
    sizes.forEach((button, i) =>
      button.addEventListener('click', () => {
        choose(sizes, i)
        for (const target of [$('#explore'), $('#like')]) {
          target.classList.toggle('compact', i === 0)
          target.classList.toggle('large', i === 2)
        }
        toast('操作按钮已切换为' + button.textContent + ' · ' + $('#explore').offsetHeight + ' px')
      }),
    )
    function showNote(clear) {
      dialog.returnValue = ''
      $('#noteTitle').textContent = clear ? '清空旅行笔记？' : '旅行笔记'
      $('#noteBody').textContent = clear
        ? '将移除多行文本中的内容。'
        : notes.value || '这篇笔记还是空的。'
      $('#confirmErase').hidden = !clear
      dialog.showModal()
    }
    listen('#saveNote', exportNote)
    listen('#previewNote', () => showNote(false))
    listen('#removeNote', () => showNote(true))
    listen('#editNote', () => {
      goKit('输入')
      notes.focus({ preventScroll: true })
      notes.scrollIntoView({ block: 'center', behavior: reduce ? 'instant' : 'smooth' })
    })
    dialog.addEventListener('close', () => {
      if (dialog.returnValue !== 'clear') return
      notes.value = ''
      toast('已清空旅行笔记')
    })
    const load = $('#loadExample'),
      unlock = $('#unlockExample')
    listen('#loadExample', () => {
      load.disabled = true
      load.setAttribute('aria-busy', 'true')
      unlock.disabled = true
      unlock.querySelector('span').textContent = '未解锁'
      load.querySelector('span').textContent = '加载中'
      $('#loadHint').textContent = '正在准备示例资源…'
      setTimeout(() => {
        load.removeAttribute('aria-busy')
        load.disabled = false
        unlock.disabled = false
        load.querySelector('span').textContent = '重新加载'
        unlock.querySelector('span').textContent = '查看奖励'
        $('#loadHint').textContent = '资源就绪'
      }, 1350)
    })
    listen('#unlockExample', () => $('#infoBox').showModal())
  }
  {
    const ui = MorsUI,
      lab = $('#configLab'),
      box = $('#labPreview'),
      options = $('#labOptions')
    const samples = {
      button: { label: '开始探索', tone: 'primary', size: 'regular', icon: 'star' },
      input: { label: '角色名', placeholder: '输入角色名', size: 'regular' },
      slider: { label: '主音量', value: 64, size: 'regular', unit: '%' },
      toggle: { label: '环境音效', value: true, size: 'regular' },
      slide: { label: '滑动确认', size: 'large', done: '已确认' },
      numberInput: {
        label: '曝光',
        value: 1.25,
        min: -5,
        max: 5,
        step: 0.01,
        precision: 3,
        suffix: 'EV',
        size: 'regular',
      },
      panel: { size: 'compact', value: 64 },
      vectorInput: {
        label: '缩放',
        value: [1, 1.5, 2],
        size: 'compact',
        linked: true,
        step: 0.01,
        precision: 2,
      },
      rangeSlider: { label: '距离', value: [20, 78], unit: ' m', min: 0, max: 100 },
      combobox: {
        label: '节点类型',
        options: [
          'Node2D',
          'Sprite2D',
          'AnimatedSprite2D',
          'Camera2D',
          'AnimationPlayer',
          'AnimationTree',
        ],
        value: 'Sprite2D',
        size: 'regular',
      },
      tagInput: { label: '分组', value: ['Player', 'NPC'], placeholder: '添加标签', size: 'regular' },
      gradientInput: {
        label: '渐变',
        value: {
          stops: [
            { pos: 0, color: '#71e1ec' },
            { pos: 0.47, color: '#a08aff' },
            { pos: 1, color: '#ffbad6' },
          ],
        },
      },
      curveInput: { label: '缓动曲线', value: [0.34, 0.06, 0.58, 0.92] },
      anchorPicker: { label: '锚点', value: 4 },
    }
    let current = 'button'
    const labels = [
      '按钮',
      '输入',
      '滑杆',
      '开关',
      '滑动',
      '数值',
      '组合',
      '向量',
      '区间',
      '搜索',
      '标签',
      '渐变',
      '曲线',
      '锚点',
    ]
    const sizes = [
      { label: '小号', value: 'compact' },
      { label: '标准', value: 'regular' },
      { label: '大号', value: 'large' },
    ]
    const tones = [
      { label: '主要', value: 'primary' },
      { label: '默认', value: 'secondary' },
      { label: '轻量', value: 'quiet' },
      { label: '危险', value: 'danger' },
    ]
    function render() {
      const spec = samples[current]
      const path = Object.hasOwn(standard, current)
        ? 'standard'
        : Object.hasOwn(game, current)
          ? 'game'
          : 'editor'
      const format = (expression) =>
        "import * as MorsUI from 'mors-ui-js/" +
        path +
        "'\nimport 'mors-ui-js/style.css'\n\ndocument.body.append(" +
        expression +
        ')'
      function make(type, props) {
        return { view: ui[type](props), source: 'MorsUI.' + type + '(' + JSON.stringify(props) + ')' }
      }
      let component
      if (current === 'panel') {
        const parts = [
          make('toggle', { label: '环境音效', size: spec.size, value: true }),
          make('slider', { label: '主音量', size: spec.size, value: spec.value }),
          make('select', {
            label: '输出设备',
            options: ['系统默认', '耳机', '扬声器'],
            size: spec.size,
          }),
        ]
        component = {
          view: ui.panel(
            parts.map((part) => part.view),
            { gap: 10 },
          ),
          source:
            'MorsUI.panel([\n  ' + parts.map((part) => part.source).join(',\n  ') + '\n],{gap:10})',
        }
      } else if (
        ['gradientInput', 'curveInput', 'anchorPicker', 'rangeSlider', 'tagInput'].includes(current)
      ) {
        const source = () => 'MorsUI.' + current + '(' + JSON.stringify(spec) + ')'
        component = {
          view: ui[current]({
            ...spec,
            onChange(value) {
              spec.value = value
              $('#labCode').textContent = format(source())
            },
          }),
          source: source(),
        }
      } else component = make(current, spec)
      box.replaceChildren(component.view)
      $('#labCode').textContent = format(component.source)
    }
    function configure() {
      options.replaceChildren()
      const spec = samples[current]
      const set = (key, value) => {
        spec[key] = value
        render()
      }
      function row(name, control) {
        const title = document.createElement('span')
        title.textContent = name
        options.append(ui.row([title, control]))
      }
      if (spec.size)
        row(
          '尺寸',
          ui.segment({
            options: sizes,
            value: spec.size,
            label: '选择尺寸',
            onChange: (value) => set('size', value),
          }),
        )
      if (current === 'button') {
        row(
          '层级',
          ui.segment({
            options: tones,
            value: spec.tone,
            label: '选择按钮层级',
            onChange: (value) => set('tone', value),
          }),
        )
        row(
          '图标',
          ui.select({
            label: '图标',
            size: 'compact',
            options: [
              { label: '无', value: '' },
              { label: '星芒', value: 'star' },
              { label: '播放', value: 'play' },
              { label: '保存', value: 'save' },
              { label: '确认', value: 'check' },
            ],
            value: spec.icon,
            onChange: (value) => set('icon', value),
          }),
        )
      }
      if (current === 'slider') {
        row(
          '方向',
          ui.segment({
            label: '滑杆方向',
            options: [
              { value: 'horizontal', label: '水平' },
              { value: 'vertical', label: '垂直' },
            ],
            value: spec.orientation || 'horizontal',
            onChange: (value) => set('orientation', value),
          }),
        )
        row(
          '数值',
          ui.segment({
            label: '数值外观',
            options: [
              { value: false, label: '行内' },
              { value: true, label: '输入框' },
            ],
            value: !!spec.boxed,
            onChange: (value) => set('boxed', value),
          }),
        )
      }
      if (current === 'vectorInput') {
        row(
          '维度',
          ui.segment({
            label: '向量维度',
            options: [2, 3, 4].map((value) => ({ value, label: value + 'D' })),
            value: spec.value.length,
            onChange: (count) => {
              spec.value = Array.from({ length: count }, (_, i) => spec.value[i] ?? 1)
              configure()
            },
          }),
        )
        row(
          '联动',
          ui.segment({
            label: '联动方式',
            options: [
              { label: '独立', value: 'none' },
              { label: '解锁', value: false },
              { label: '等比', value: true },
            ],
            value: spec.linked ?? 'none',
            onChange: (v) => {
              if (v === 'none') delete spec.linked
              else spec.linked = v
              configure()
            },
          }),
        )
        row(
          '初始值',
          ui.vectorInput({
            ...spec,
            size: 'compact',
            disabled: false,
            onChange: (value) => set('value', value),
          }),
        )
      }
      if (current === 'combobox')
        row(
          '初始值',
          ui.select({
            ...spec,
            size: 'compact',
            disabled: false,
            onChange: (value) => set('value', value),
          }),
        )
      if (['gradientInput', 'curveInput', 'anchorPicker', 'rangeSlider', 'tagInput'].includes(current)) {
        const hint = document.createElement('small')
        hint.className = 'labHint'
        hint.textContent = '直接调整预览，代码中的初始值会同步更新。'
        options.prepend(hint)
      }
      if (current === 'numberInput') {
        row(
          '步长',
          ui.segment({
            label: '拖动步长',
            options: [0.01, 0.1, 1].map((value) => ({ label: String(value), value })),
            value: spec.step,
            onChange: (value) => set('step', value),
          }),
        )
        row(
          '初始值',
          ui.numberInput({
            ...spec,
            size: 'compact',
            disabled: false,
            onChange: (value) => set('value', value),
          }),
        )
      }
      if (current === 'slider')
        row(
          '单位',
          ui.input({
            label: '数值单位',
            size: 'compact',
            value: spec.unit,
            onChange: (value) => set('unit', value),
          }),
        )
      if (current === 'panel' || current === 'slider')
        row(
          '初始值',
          ui.slider({
            label: '',
            size: 'compact',
            value: spec.value,
            onChange: (value) => set('value', value),
          }),
        )
      if (current === 'toggle')
        row(
          '初始值',
          ui.segment({
            label: '开关状态',
            options: [
              { label: '关', value: false },
              { label: '开', value: true },
            ],
            value: spec.value,
            onChange: (value) => set('value', value),
          }),
        )
      if (current !== 'panel') {
        const key = ['tagInput', 'input'].includes(current)
          ? 'placeholder'
          : current === 'numberInput'
            ? 'suffix'
            : current === 'rangeSlider'
              ? 'unit'
              : 'label'
        const text = ui.input({
          label: '组件文案',
          value: spec[key],
          size: 'compact',
          onChange: (value) => set(key, value),
        })
        text.maxLength = 16
        row(
          key === 'label' && !['button', 'slide', 'toggle', 'slider'].includes(current)
            ? '读屏名称'
            : key === 'unit' || key === 'suffix'
              ? '单位'
              : '文案',
          text,
        )
        const states = [
          { label: '正常', value: 'normal' },
          { label: '禁用', value: 'disabled' },
        ]
        if (current === 'button')
          states.push({ label: '选中', value: 'pressed' }, { label: '加载', value: 'busy' })
        row(
          '状态',
          ui.segment({
            label: '交互状态',
            options: states,
            value: states.find((state) => spec[state.value])?.value || 'normal',
            onChange: (value) => {
              for (const key of ['disabled', 'pressed', 'busy']) delete spec[key]
              if (value !== 'normal') spec[value] = true
              render()
            },
          }),
        )
      }
      render()
    }
    $('#labTypes').append(
      ui.segment({
        options: Object.keys(samples).map((value, i) => ({ value, label: labels[i] })),
        label: '组件类型',
        onChange: (value) => {
          current = value
          configure()
        },
      }),
    )
    listen('#openLab', () => {
      configure()
      lab.showModal()
    })
    listen('#exitLab', () => lab.close())
    let feedback
    listen('#copyLab', async () => {
      const text = $('#labCode')
      try {
        await navigator.clipboard.writeText(text.textContent)
        $('#copyLab').textContent = '已复制'
      } catch {
        const selection = getSelection(),
          range = document.createRange()
        range.selectNodeContents(text)
        selection.removeAllRanges()
        selection.addRange(range)
        $('#copyLab').textContent = document.execCommand('copy') ? '已复制' : '请手动复制'
      }
      clearTimeout(feedback)
      feedback = setTimeout(() => ($('#copyLab').textContent = '复制代码'), 1400)
    })
  }

  $('#slideExample').append(
    MorsUI.slide({
      label: '滑动前往浮空群岛',
      size: 'large',
      done: '已抵达',
      onConfirm() {
        setMap(3)
        toast('已切换至浮空群岛')
      },
    }),
  )
  function exportNote() {
    const url = URL.createObjectURL(
      new Blob([$('.multiline textarea').value], { type: 'text/plain;charset=utf-8' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = '旅行笔记.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
  }
  bindToggle($('#like'), () => pop($('#like svg')))
  listen('#explore', () => toast('出发前往' + $('#region').textContent))
  const numeric = $('#num')
  MorsUI.bindNumber(numeric, { host: numeric.parentElement })
  function changeNumber(value) {
    const amount = cl(Math.round(value) || 0, 0, 99)
    numeric.value = amount
    $('#minus').disabled = amount === 0
    $('#plus').disabled = amount === 99
  }
  listen('#minus', () => changeNumber(numeric.valueAsNumber - 1))
  listen('#plus', () => changeNumber(numeric.valueAsNumber + 1))
  numeric.addEventListener('change', () => changeNumber(numeric.valueAsNumber))
  numeric.addEventListener('input', () => {
    $('#minus').disabled = numeric.valueAsNumber <= 0
    $('#plus').disabled = numeric.valueAsNumber >= 99
  })
  $('#name').addEventListener(
    'input',
    (event) => ($('#count').textContent = event.target.value.length + '/12'),
  )
  const volumeSlider = MorsUI.slider({ label: '主音量', value: 64 })
  volumeSlider.classList.add('sliderRow')
  volumeSlider.querySelector('.morsRange').id = 'range'
  volumeSlider.querySelector('input[type=number]').id = 'volume'
  $('#volumeSlot').replaceWith(volumeSlider)
  function setVolume(amount) {
    volumeSlider.setValue(amount)
  }
  for (const [label, value] of [
    ['低频', 72],
    ['中频', 48],
    ['高频', 84],
  ]) {
    $('.faders').append(MorsUI.slider({ label, value, unit: '', orientation: 'vertical' }))
  }
  const color = $('#color')
  function setColor(value) {
    color.value = value
    color.dispatchEvent(new Event('input'))
  }
  const destinations = all('.scroll .option')
  const regionOptions = all('#options .option')
  const mapTree = MorsUI.tree({
    label: '世界地图',
    value: '0',
    expanded: ['map'],
    size: 'compact',
    items: [
      {
        id: 'map',
        label: '世界地图',
        selectable: false,
        children: destinations.map((el, i) => ({ id: String(i), label: el.textContent.trim() })),
      },
    ],
    onChange: (id) => setMap(Number(id)),
  })
  $('#mapTree').append(mapTree)
  function setMap(index) {
    choose(destinations, index)
    choose(regionOptions, index)
    mapTree.setValue(String(index))
    $('#region').textContent = destinations[index].textContent
  }
  destinations.forEach((item, index) => item.addEventListener('click', () => setMap(index)))
  function setupPopup(triggerSelector, select) {
    const trigger = $(triggerSelector)
    const container = trigger.parentElement
    const menu = trigger.nextElementSibling
    const items = Array.from(menu.querySelectorAll('button'))
    const close = () => {
      menu.hidden = true
      trigger.setAttribute('aria-expanded', false)
    }
    function open(keyboard) {
      trigger.setAttribute('aria-expanded', true)
      menu.hidden = false
      const bounds = trigger.getBoundingClientRect()
      const below = innerHeight - bounds.bottom - 16
      const above = bounds.top - 16
      const opensUp = below < menu.scrollHeight && above > below
      menu.classList.toggle('above', opensUp)
      menu.style.setProperty('--available', Math.max(48, opensUp ? above : below) + 'px')
      const active = items.find(pressed) || items[0] || menu.querySelector('[tabindex]')
      if (active) {
        menu.scrollTop = active.offsetTop + active.offsetHeight / 2 - menu.clientHeight / 2
        if (keyboard) active.focus({ preventScroll: true })
      }
    }
    trigger.addEventListener('click', (event) => (menu.hidden ? open(!event.detail) : close()))
    items.forEach((item, index) =>
      item.addEventListener('click', () => {
        close()
        trigger.focus({ preventScroll: true })
        select(index)
      }),
    )
    document.addEventListener('pointerdown', (event) => {
      if (!menu.hidden && !container.contains(event.target)) close()
    })
    container.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !container.contains(event.relatedTarget)) close()
    })
    container.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        close()
        trigger.focus()
        return
      }
      if (!items.length || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      if (menu.hidden) {
        open(true)
        return
      }
      const current = items.indexOf(document.activeElement)
      const delta = event.key === 'ArrowDown' ? 1 : -1
      const target =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? items.length - 1
            : (Math.max(current, 0) + delta + items.length) % items.length
      items[target].focus()
    })
  }
  setupPopup('#choose', setMap)
  setupPopup('#detail')
  setupPopup('#menuButton', (index) => {
    if (index === 0) setVolume(64)
    if (index === 1) {
      $('#removeNote').click()
      return
    }
    if (index === 2) setColor('#a395ff')
    toast(['已恢复默认音量', '已清空旅行笔记', '已重置颜色'][index])
  })
  let progress = 68
  function advance() {
    progress = progress === 100 ? 8 : Math.min(progress + 16, 100)
    MorsUI.paintProgress($('#progress'), progress)
  }
  listen('#progress', advance)
  pilot($('#progress'), 1450, 1450, advance)
  const skill = $('#skill'),
    ring = $('#skill circle'),
    timer = $('#skill output')
  let remaining = 0,
    manual = false
  function drawTimer() {
    ring.style.strokeDashoffset = (remaining / 4) * 100
    const value = remaining > 0 ? remaining.toFixed(1) : ''
    if (timer.textContent !== value) timer.textContent = value
    skill.classList.toggle('busy', !!remaining)
  }
  const cooldown = {
    step(delta) {
      const pilotState = skill.closest('.cell')._p
      if (AP.covered || !pilotState.vis || (!manual && !pilotState.free)) return false
      remaining = Math.max(0, remaining - delta)
      drawTimer()
      if (!remaining) {
        pop(skill)
        manual = false
        autoCast.schedule(2000)
      }
      return !!remaining
    },
  }
  function cast(byHand) {
    if (remaining && manual) return
    manual = byHand
    remaining = 4
    wake(cooldown)
  }
  listen('#skill', () => cast(true))
  const autoCast = pilot(
    skill,
    1000,
    0,
    () => cast(false),
    () => {
      if (remaining) wake(cooldown)
      return remaining > 0
    },
  )
  listen('#fold', () => {
    const button = $('#fold')
    const expanded = button.getAttribute('aria-expanded') === 'true'
    button.setAttribute('aria-expanded', !expanded)
    $('#quest').setAttribute('aria-hidden', expanded)
  })
  const modal = $('#modal')
  listen('#showDialog', () => {
    modal.returnValue = ''
    modal.showModal()
  })
  modal.addEventListener('close', () => {
    if (modal.returnValue === 'go') {
      setMap(3)
      toast('已切换至浮空群岛')
    }
  })
  listen('#showInfo', () => $('#infoBox').showModal())
  listen('#hint', () => $('.tip').classList.toggle('shown'))
  $('#hint').addEventListener('blur', () => $('.tip').classList.remove('shown'))
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      $('.tip').classList.remove('shown')
      $('#hint').blur()
    }
  })
  const tabs = all('.subtab')
  const panels = all('.tabPanel [role=tabpanel]')
  function selectPanel(index) {
    tabs.forEach((tab, position) => {
      tab.setAttribute('aria-selected', index === position)
      tab.tabIndex = index === position ? 0 : -1
      panels[position].hidden = index !== position
    })
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectPanel(index))
    tab.addEventListener('keydown', (event) => {
      const positions = {
        ArrowLeft: (index + tabs.length - 1) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      }
      if (!Object.hasOwn(positions, event.key)) return
      event.preventDefault()
      const target = positions[event.key]
      selectPanel(target)
      tabs[target].focus()
    })
  })
  function setupSplit(handle, vertical, start) {
    const box = handle.parentElement
    const axis = vertical ? 'clientY' : 'clientX'
    function resize(percent) {
      const value = cl(Math.round(percent), 28, 72)
      box.style.setProperty(vertical ? '--top' : '--left', value + '%')
      handle.setAttribute('aria-valuenow', value)
    }
    let grab
    handle.addEventListener('pointerdown', (event) => {
      if (event.button || grab) return
      grab = {
        start: event[axis],
        size: vertical ? box.clientHeight : box.clientWidth,
        value: Number(handle.getAttribute('aria-valuenow')),
      }
      handle.setPointerCapture(event.pointerId)
    })
    handle.addEventListener('pointermove', (event) => {
      if (grab && handle.hasPointerCapture(event.pointerId))
        resize(grab.value + ((event[axis] - grab.start) * 100) / grab.size)
    })
    handle.addEventListener('lostpointercapture', () => (grab = null))
    handle.addEventListener('dblclick', () => resize(start))
    handle.addEventListener('keydown', (event) => {
      const keys = vertical ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight']
      if (![...keys, 'Home', 'End'].includes(event.key)) return
      event.preventDefault()
      const delta = event.key === keys[1] ? 4 : -4
      resize(
        event.key === 'Home'
          ? 28
          : event.key === 'End'
            ? 72
            : Number(handle.getAttribute('aria-valuenow')) + delta,
      )
    })
  }
  setupSplit($('#handle'), false, 45)
  setupSplit($('#vHandle'), true, 50)
  {
    const pads = all('.picker')
    let h = 0,
      s = 0,
      v = 0
    function paint(hex) {
      $('#color').value = hex
      $('#hex').textContent = hex.toUpperCase()
      $('.colorField').style.setProperty('--sample', hex)
      for (const pad of pads) {
        pad.style.setProperty('--sample', hex)
        pad.style.setProperty('--hue', 'hsl(' + h + ' 100% 50%)')
        pad.style.setProperty('--sat', s * 100 + '%')
        pad.style.setProperty('--dark', (1 - v) * 100 + '%')
        pad.querySelector('.hue').value = Math.round(h)
        pad.querySelector('.colorHex').value = hex.toUpperCase()
        pad
          .querySelector('.spectrum')
          .setAttribute(
            'aria-label',
            '饱和度 ' + Math.round(s * 100) + '%，明度 ' + Math.round(v * 100) + '%，方向键调整',
          )
      }
    }
    function fromHex(hex) {
      const [r, g, b] = hex
        .slice(1)
        .match(/../g)
        .map((pair) => parseInt(pair, 16) / 255)
      v = Math.max(r, g, b)
      const delta = v - Math.min(r, g, b)
      s = v ? delta / v : 0
      if (delta)
        h =
          ((v === r ? (g - b) / delta : v === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) * 60 +
            360) %
          360
      paint(hex)
    }
    function fromHSV() {
      const rgb = [5, 3, 1].map((n) => {
        const k = (n + h / 60) % 6
        return Math.round(255 * v * (1 - s * cl(Math.min(k, 4 - k), 0, 1)))
          .toString(16)
          .padStart(2, '0')
      })
      paint('#' + rgb.join(''))
    }
    for (const pad of pads) {
      const plane = pad.querySelector('.spectrum'),
        hex = pad.querySelector('.colorHex')
      let bounds
      function drag(event) {
        s = cl((event.clientX - bounds.left) / bounds.width, 0, 1)
        v = 1 - cl((event.clientY - bounds.top) / bounds.height, 0, 1)
        fromHSV()
      }
      plane.addEventListener('pointerdown', (event) => {
        if (event.button) return
        bounds = plane.getBoundingClientRect()
        plane.setPointerCapture(event.pointerId)
        drag(event)
      })
      plane.addEventListener('pointermove', (event) => {
        if (plane.hasPointerCapture(event.pointerId)) drag(event)
      })
      plane.addEventListener('keydown', (event) => {
        if (!event.key.startsWith('Arrow')) return
        event.preventDefault()
        const step = event.shiftKey ? 0.1 : 0.01
        s = cl(s + step * ((event.key === 'ArrowRight') - (event.key === 'ArrowLeft')), 0, 1)
        v = cl(v + step * ((event.key === 'ArrowUp') - (event.key === 'ArrowDown')), 0, 1)
        fromHSV()
      })
      pad.querySelector('.hue').addEventListener('input', (event) => {
        h = Number(event.target.value)
        fromHSV()
      })
      hex.addEventListener('change', () => {
        if (/^#?[a-f0-9]{6}$/i.test(hex.value)) setColor('#' + hex.value.slice(-6))
        else {
          hex.value = $('#hex').textContent
          toast('请输入六位十六进制颜色')
        }
      })
      hex.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') hex.blur()
      })
    }
    color.addEventListener('input', () => fromHex(color.value))
    fromHex(color.value)
    setupPopup('#paletteOpen')
  }
  {
    const code = $('#codeInput'),
      view = $('.codeBox pre'),
      lines = $('.numbers')
    function sync() {
      view.scrollTop = lines.scrollTop = code.scrollTop
      view.scrollLeft = code.scrollLeft
    }
    function highlight() {
      const source = code.value
      const parts = source.split(
        /(\b(?:extends|func|var|const|if|else|return|for|in|while|class_name|true|false|[0-9]+(?:\.[0-9]+)?)\b)/g,
      )
      const buffer = document.createDocumentFragment()
      parts.forEach((part, index) => {
        if (index % 2 === 0) {
          buffer.append(part)
          return
        }
        const mark = document.createElement(/^[0-9]/.test(part) ? 'em' : 'b')
        mark.textContent = part
        buffer.append(mark)
      })
      view.replaceChildren(buffer, '\n')
      lines.textContent = source
        .split('\n')
        .map((_, i) => i + 1)
        .join('\n')
      sync()
    }
    code.addEventListener('input', highlight)
    code.addEventListener('scroll', sync, { passive: true })
    highlight()
  }
  {
    const joy = $('#joy'),
      thumb = joy.querySelector('i')
    const x = mk(0, 330, 0.84),
      y = mk(0, 330, 0.84)
    let bounds
    function move(dx, dy) {
      const length = Math.max(1, Math.hypot(dx, dy))
      x.t = dx / length
      y.t = dy / length
      if (reduce) {
        x.x = x.t
        y.x = y.t
      }
      wake(stick)
    }
    const axes = [x, y]
    const joyFields = axes.map((axis, i) => {
      const name = i ? 'Y' : 'X',
        other = axes[1 - i]
      const host = MorsUI.numberInput({
        size: 'compact',
        label: '摇杆 ' + name,
        axis: name,
        min: -1,
        max: 1,
        step: 0.01,
        precision: 2,
        value: 0,
        onChange(value) {
          const limit = Math.floor(Math.sqrt(Math.max(0, 1 - other.t * other.t)) * 100 + 1e-6) / 100
          axis.x = axis.t = cl(value, -limit, limit)
          axis.v = 0
          other.x = other.t
          other.v = 0
          paintStick()
        },
        onCommit() {
          paintStick(true)
        },
      })
      $('#joyAxes').append(host)
      const input = host.querySelector('input')
      input.id = 'joy' + name
      input.value = '0.00'
      return input
    })
    function paintStick(force = false) {
      const radius = 33 / Math.max(1, Math.hypot(x.x, y.x))
      thumb.style.transform = 'translate3d(' + f2(x.x * radius) + 'px,' + f2(y.x * radius) + 'px,0)'
      joyFields.forEach((field, i) => {
        const n = axes[i].x,
          next = f2(Math.abs(n) < 0.005 ? 0 : cl(n, -1, 1))
        if ((force || field !== document.activeElement) && field.value !== next) field.value = next
      })
    }
    const stick = {
      step(delta) {
        const a = sp(x, delta, 0.001),
          b = sp(y, delta, 0.001)
        paintStick()
        return a || b
      },
    }
    function track(event) {
      move(
        (event.clientX - bounds.left - bounds.width / 2) / 33,
        (event.clientY - bounds.top - bounds.height / 2) / 33,
      )
    }
    joy.addEventListener('pointerdown', (event) => {
      if (event.button) return
      bounds = joy.getBoundingClientRect()
      joy.setPointerCapture(event.pointerId)
      track(event)
    })
    joy.addEventListener('pointermove', (event) => {
      if (joy.hasPointerCapture(event.pointerId)) track(event)
    })
    const reset = () => move(0, 0)
    joy.addEventListener('lostpointercapture', reset)
    joy.addEventListener('blur', reset)
    joy.addEventListener('keydown', (event) => {
      if (!event.key.startsWith('Arrow')) return
      event.preventDefault()
      move(
        (event.key === 'ArrowRight') - (event.key === 'ArrowLeft'),
        (event.key === 'ArrowDown') - (event.key === 'ArrowUp'),
      )
    })
    joy.addEventListener('keyup', (event) => {
      if (event.key.startsWith('Arrow')) reset()
    })
  }
  {
    const sizes = all('.textureSize button'),
      slots = all('.bagGrid button')
    sizes.forEach(
      (button, i) =>
        (button.onclick = () => {
          choose(sizes, i)
          $('.textureFrame').style.setProperty('--zoom', Number(button.textContent) / 64)
        }),
    )
    slots.forEach((button, i) => {
      button.onclick = () => choose(slots, i)
      button.onkeydown = (event) => {
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key]
        if (!step) return
        event.preventDefault()
        const next = cl(i + step, 0, slots.length - 1)
        slots[next].focus()
        choose(slots, next)
      }
    })
    all('.flowDemo button').forEach(
      (button) =>
        (button.onclick = () => {
          const on = !pressed(button)
          button.setAttribute('aria-pressed', on)
          button.querySelector('use').setAttribute('href', on ? '#check' : '#add')
        }),
    )
    const strip = $('.strip'),
      [prev, next] = all('.stripWrap button')
    function refreshStrip() {
      prev.disabled = strip.scrollLeft < 1
      next.disabled = strip.scrollWidth - strip.scrollLeft - strip.clientWidth < 1
    }
    strip.addEventListener('scroll', refreshStrip, { passive: true })
    new ResizeObserver(refreshStrip).observe(strip)
    function roll(direction) {
      strip.scrollBy({
        left: direction * (strip.firstElementChild.offsetWidth + 8),
        behavior: reduce ? 'instant' : 'smooth',
      })
    }
    prev.onclick = () => roll(-1)
    next.onclick = () => roll(1)
    strip.onkeydown = (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault()
        roll(event.key === 'ArrowLeft' ? -1 : 1)
      }
    }
  }
  {
    const menus = all('.kitMenus .drop>button')
    setupPopup('#bar0', (index) => (index ? exportNote() : $('#pickFile').click()))
    setupPopup('#bar1', (index) => $('#actions').querySelectorAll('button')[index ? 0 : 1].click())
    setupPopup('#bar2', (index) => goKit(index ? '动画' : '编辑器'))
    $('.kitMenus').addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault()
      const current = menus.indexOf(event.target.closest('.drop').firstElementChild)
      const next = menus[(current + (event.key === 'ArrowLeft' ? 2 : 1)) % 3]
      const open = menus[current].getAttribute('aria-expanded') === 'true'
      next.focus()
      if (open) next.click()
    })
  }

  {
    const defaults = { x: 0, y: 0, rotation: 0, scale: 100, opacity: 100, visible: true }
    const resources = [
      ['items', 'Crystal', 'gem'],
      ['items', 'Moon', 'moon'],
      ['items', 'Starbolt', 'bolt'],
      ['world', 'Planet', 'planet'],
      ['world', 'Atlas', 'i-map'],
      ['interface', 'Backpack', 'i-pack'],
      ['interface', 'Trophy', 'i-trophy'],
    ].map(([folder, name, icon]) => ({
      folder,
      name,
      icon,
      path: 'res://' + folder + '/' + name + '.svg',
      ...defaults,
    }))
    $('#mTarget').replaceChildren(
      ...resources.map((resource) => new Option(resource.name, resource.icon)),
    )
    const labels = {
      x: '位置 X',
      y: '位置 Y',
      rotation: '旋转',
      scale: '缩放',
      opacity: '不透明度',
      visible: '可见',
    }
    const typeNames = { info: '消息', warning: '警告', error: '错误' }
    const filters = all('.levels button')
    const enabledLevels = new Set(['info', 'warning', 'error'])
    const sprite = $('#sprite')
    const historyBack = [],
      historyForward = [],
      messages = []
    let selected = resources[0]
    const node = (tag, content) => {
      const element = document.createElement(tag)
      if (content !== undefined) element.textContent = content
      return element
    }
    function paintLogs() {
      const query = $('#logQuery').value.trim().toLowerCase()
      const enabled = enabledLevels
      const grouped = []
      for (const record of messages) {
        const last = grouped.at(-1)
        if (pressed($('#merge')) && last?.message === record.message && last.level === record.level)
          last.count++
        else grouped.push({ ...record, count: 1 })
      }
      for (const filter of filters) {
        filter.setAttribute('aria-pressed', enabled.has(filter.dataset.level))
        filter.querySelector('b').textContent = messages.filter(
          (item) => item.level === filter.dataset.level,
        ).length
      }
      const rows = []
      for (const record of grouped) {
        if (!enabled.has(record.level) || !record.message.toLowerCase().includes(query)) continue
        const row = node('p')
        row.dataset.level = record.level
        const suffix = record.count > 1 ? '  × ' + record.count : ''
        row.append(
          node('time', record.time),
          node('b', typeNames[record.level]),
          node('span', record.message + suffix),
        )
        rows.push(row)
      }
      if (!rows.length) {
        const empty = node('p', messages.length ? '没有匹配的消息' : '输出已清空')
        empty.className = 'empty'
        rows.push(empty)
      }
      const recent = $('#lastLog'),
        lastRow = rows.at(-1)
      recent.textContent = lastRow.querySelector('span')?.textContent || lastRow.textContent
      recent.title = recent.textContent
      recent.dataset.level = lastRow.dataset.level || ''
      const output = $('#logs')
      output.replaceChildren(...rows)
      output.scrollTop = output.scrollHeight
    }
    function log(message, level = 'info') {
      messages.push({ message, level, time: new Date().toTimeString().slice(0, 8) })
      if (messages.length > 200) messages.shift()
      paintLogs()
    }
    for (const button of filters)
      bindToggle(button, (on) => {
        if (on) enabledLevels.add(button.dataset.level)
        else enabledLevels.delete(button.dataset.level)
        paintLogs()
      })
    bindToggle($('#merge'), paintLogs)
    listen('#clearLog', () => {
      messages.length = 0
      paintLogs()
    })
    bindSearch($('#logQuery'), paintLogs)
    function drawPreview() {
      const { x, y, rotation, scale, opacity, visible } = selected
      sprite.style.transform =
        'translate(' + x + 'px,' + y + 'px) rotate(' + rotation + 'deg) scale(' + scale / 100 + ')'
      sprite.style.opacity = opacity / 100
      sprite.hidden = !visible || !opacity
      const demo = $('#demoSprite')
      demo.hidden = sprite.hidden
      demo.style.opacity = sprite.style.opacity
      demo.style.transform =
        'translate(' +
        x * 0.45 +
        'px,' +
        y * 0.2 +
        'px) rotate(' +
        rotation +
        'deg) scale(' +
        scale / 100 +
        ')'
      $('#coords').classList.toggle('hiddenObject', sprite.hidden)
    }
    const bindings = []
    const specs = {
      position: {
        label: '位置',
        search: 'position x y',
        axes: ['x', 'y'],
        min: -100,
        max: 100,
        step: 1,
        precision: 2,
      },
      rotation: { label: '旋转', min: -180, max: 180, unit: '°' },
      scale: { label: '缩放', min: 30, max: 180, unit: '%' },
      opacity: { label: '不透明度', search: 'opacity modulate', min: 0, max: 100, unit: '%' },
      visible: { label: '可见' },
    }
    // The workspace owns undo and data. Standard controls own interaction and layout.
    function mountProperty(slot, key, inline = false) {
      const spec = specs[key] || specs.position
      const axes = inline ? [key] : spec.axes || [key]
      let before
      const opt = {
        ...spec,
        size: 'compact',
        value: axes.length === 1 ? selected[key] : axes.map((k) => selected[k]),
        onChange(value) {
          before ??= snapshot()
          if (axes.length === 1) selected[key] = value
          else axes.forEach((k, i) => (selected[k] = value[i]))
          syncFields(binding)
        },
        onCommit() {
          if (before) commit(before)
          before = null
          syncFields()
        },
        onCancel() {
          if (before) Object.assign(selected, before)
          before = null
          syncFields()
        },
      }
      let view, control
      if (inline) {
        const axis = key === 'scale' ? '' : key.toUpperCase()
        view = control = MorsUI.numberInput({
          ...opt,
          label: labels[key],
          axis,
          inline: true,
          suffix: spec.unit,
        })
      } else {
        const kind = spec.axes ? 'vector' : key === 'visible' ? 'toggle' : 'slider'
        view = control = MorsUI.propertyField({ ...opt, kind })
      }
      const binding = { axes, control }
      bindings.push(binding)
      if (!inline) {
        view.classList.add('prop')
        view.dataset.search = spec.search || key
      }
      control
        .querySelectorAll('input')
        .forEach((field, i) => (field.dataset.prop = axes.length === 1 ? key : axes[i]))
      slot.replaceWith(view)
    }
    for (const slot of all('[data-property]')) mountProperty(slot, slot.dataset.property)
    for (const slot of all('#coords [data-axis]')) mountProperty(slot, slot.dataset.axis, true)
    function syncFields(source) {
      if (!source || source.axes.includes('visible')) syncEyes()
      for (const binding of bindings) {
        const { axes, control } = binding
        if (binding === source || (source && !axes.some((k) => source.axes.includes(k)))) continue
        control.setValue(axes.length === 1 ? selected[axes[0]] : axes.map((k) => selected[k]))
      }
      drawPreview()
    }
    const sceneGroups = [
      { name: 'World', children: ['Crystal', 'Moon', 'Planet'] },
      { name: 'Effects', children: ['Starbolt'] },
      { name: 'HUD', children: ['Atlas', 'Backpack', 'Trophy'] },
    ]
    const filesByFolder = [...new Set(resources.map((resource) => resource.folder))].map((folder) => ({
      name: folder,
      children: resources
        .filter((resource) => resource.folder === folder)
        .map((resource) => resource.name),
    }))
    function resourceTree(scene, groups) {
      const id = scene ? 'sceneTree' : 'fileTree',
        slot = $('#' + id)
      const items = [
        {
          id: 'root',
          label: scene ? 'Main' : 'res://',
          selectable: false,
          children: groups.map((group) => ({
            id: group.name,
            label: group.name,
            selectable: false,
            children: group.children.map((name) => {
              const resource = resources.find((item) => item.name === name)
              return { id: name, label: scene ? name : name + '.svg', title: resource.path, resource }
            }),
          })),
        },
      ]
      const tree = MorsUI[id]({
        items,
        label: slot.getAttribute('aria-label'),
        value: selected.name,
        expanded: ['root', groups[0].name],
        empty: '没有匹配项',
        visibilityLabel: (label, shown) => (shown ? '隐藏 ' : '显示 ') + label,
        renderIcon(item) {
          if (!item.resource)
            return MorsUI.icon(scene ? (item.id === 'root' ? 'hierarchy' : 'node2d') : 'folder')
          const glyph = MorsUI.icon(item.resource.icon)
          glyph.setAttribute('viewBox', '0 0 64 64')
          glyph.setAttribute('class', 'art')
          return glyph
        },
        onChange(name, { resource }) {
          activate(resource)
          log(scene ? '选中节点 ' + name : '打开 ' + resource.path)
        },
        onVisibilityChange(name, shown, { resource }) {
          activate(resource)
          const before = snapshot()
          resource.visible = shown
          syncFields()
          commit(before)
        },
      })
      tree.classList.add(id, 'hierarchy')
      tree.id = id
      slot.replaceWith(tree)
      return tree
    }
    const sceneTree = resourceTree(true, sceneGroups),
      fileTree = resourceTree(false, filesByFolder)
    function syncEyes() {
      for (const item of resources) sceneTree.setVisible(item.name, item.visible)
    }
    function activate(resource) {
      selected = resource
      for (const tree of [sceneTree, fileTree]) {
        tree.setValue(resource.name)
        tree.reveal(resource.name)
      }
      const group = sceneGroups.find((entry) => entry.children.includes(selected.name))
      const scenePath = 'Main/' + group.name + '/' + selected.name
      $('#scenePath code').textContent = scenePath
      $('#scenePath').title = '定位节点 ' + scenePath
      $('#assetPath code').textContent = selected.path
      $('#assetPath').title = '定位文件 ' + selected.path
      $('#filePath').textContent = selected.path
      $('.inspectName strong').textContent = selected.name
      $('#partName').textContent = $('#assetSlot b').textContent = selected.name
      $('#assetSlot small').textContent = selected.path
      for (const hit of all('#partResults button'))
        hit.setAttribute('aria-pressed', hit.dataset.name === selected.name)
      for (const icon of all(
        '#sprite use,.inspectName use,#demoSprite use,#partContext .art use,#assetSlot .art use',
      ))
        icon.setAttribute('href', '#' + selected.icon)
      syncFields()
    }
    const drawScene = () => sceneTree.setFilter($('#sceneQuery').value)
    const drawFiles = () => fileTree.setFilter($('#fileQuery').value)
    bindSearch($('#sceneQuery'), drawScene)
    bindSearch($('#fileQuery'), drawFiles)
    function revealPath(tree, query, draw) {
      query.value = ''
      draw()
      tree.reveal(selected.name, { focus: true })
    }
    listen('#scenePath', () => revealPath(sceneTree, $('#sceneQuery'), drawScene))
    listen('#assetPath', () => revealPath(fileTree, $('#fileQuery'), drawFiles))
    $('#propertyQuery').addEventListener('input', (event) => {
      const query = event.target.value.trim().toLowerCase()
      for (const group of all('#properties details')) {
        const title = group.querySelector('summary').textContent.toLowerCase()
        for (const row of group.querySelectorAll('.prop')) {
          row.hidden = !(
            title +
            ' ' +
            row.dataset.search +
            ' ' +
            row.firstElementChild.textContent
          ).includes(query)
        }
        group.hidden = !group.querySelector('.prop:not([hidden])')
        if (query) group.open = true
      }
      $('#noProperty').hidden = !!$('#properties details:not([hidden])')
    })
    function refreshHistory() {
      for (const button of all('[data-action=undo]')) button.disabled = !historyBack.length
      for (const button of all('[data-action=redo]')) button.disabled = !historyForward.length
    }
    function snapshot() {
      return Object.fromEntries(Object.keys(defaults).map((key) => [key, selected[key]]))
    }
    function commit(before) {
      const after = snapshot()
      const changes = Object.keys(after).filter((key) => before[key] !== after[key])
      if (!changes.length) return
      historyBack.push({ resource: selected, before, after })
      if (historyBack.length > 100) historyBack.shift()
      historyForward.length = 0
      refreshHistory()
      const summary = changes
        .map(
          (key) => labels[key] + ' = ' + (key === 'visible' ? (after[key] ? '是' : '否') : after[key]),
        )
        .join('，')
      log(selected.name + ' · ' + summary)
      if (changes.includes('opacity') && !selected.opacity)
        log('不透明度为 0，预览对象已隐藏。', 'warning')
    }
    function replay(from, to, key, text) {
      if (!from.length) return
      const action = from.pop()
      to.push(action)
      Object.assign(action.resource, action[key])
      if (selected !== action.resource) {
        $('#fileQuery').value = ''
        $('#sceneQuery').value = ''
        selected = action.resource
        drawFiles()
        drawScene()
      }
      activate(action.resource)
      log(text + ' · ' + selected.name)
      refreshHistory()
    }
    for (const button of all('[data-action=undo]'))
      button.addEventListener('click', () => replay(historyBack, historyForward, 'before', '撤销'))
    for (const button of all('[data-action=redo]'))
      button.addEventListener('click', () => replay(historyForward, historyBack, 'after', '重做'))
    const grids = all('[data-action=grid]')
    for (const button of grids)
      bindToggle(button, (on) => {
        for (const toggle of grids) toggle.setAttribute('aria-pressed', on)
        for (const grid of all('#editor .graph,#demoGrid')) grid.classList.toggle('off', !on)
      })
    const demoResults = $('#partResults')
    function listResources(query) {
      demoResults.replaceChildren()
      for (const resource of resources) {
        if (!resource.path.toLowerCase().includes(query)) continue
        const hit = node('button')
        hit.type = 'button'
        hit.className = 'morsButton quiet compact'
        hit.dataset.name = resource.name
        hit.innerHTML =
          '<svg class="art" viewBox="0 0 64 64" aria-hidden="true"><use href="#' +
          resource.icon +
          '"/></svg>'
        hit.append(resource.name)
        hit.setAttribute('aria-pressed', resource === selected)
        hit.addEventListener('click', () => {
          activate(resource)
          log('选中节点 ' + resource.name)
        })
        demoResults.append(hit)
      }
      if (!demoResults.children.length) demoResults.textContent = '没有匹配的资源'
    }
    bindSearch($('#partQuery'), listResources)
    listResources('')
    listen('#viewParts', () => goKit('编辑器'))
    listen('#assetSlot', () => $('#pickFile').click())
    listen('#resetSprite', () => {
      const before = snapshot()
      Object.assign(selected, defaults)
      commit(before)
      syncFields()
    })
    const offsets = [
      [-10, 0],
      [0, -10],
      [0, 10],
      [10, 0],
    ]
    for (const button of all('.stepGroup button')) {
      button.addEventListener('click', () => {
        const before = snapshot(),
          [dx, dy] = offsets[button.dataset.offset]
        selected.x = cl(+f2(selected.x + dx), -100, 100)
        selected.y = cl(+f2(selected.y + dy), -100, 100)
        syncFields()
        commit(before)
      })
    }
    let drag = null
    sprite.addEventListener('pointerdown', (event) => {
      if (event.button || drag) return
      sprite.setPointerCapture(event.pointerId)
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, before: snapshot() }
    })
    sprite.addEventListener('pointermove', (event) => {
      if (drag?.id !== event.pointerId) return
      selected.x = cl(Number((drag.before.x + event.clientX - drag.x).toFixed(2)), -100, 100)
      selected.y = cl(Number((drag.before.y + event.clientY - drag.y).toFixed(2)), -100, 100)
      syncFields()
    })
    sprite.addEventListener('lostpointercapture', (event) => {
      if (drag?.id !== event.pointerId) return
      commit(drag.before)
      drag = null
    })
    sprite.addEventListener('keydown', (event) => {
      const offsets = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
      if (!Object.hasOwn(offsets, event.key)) return
      event.preventDefault()
      const before = snapshot(),
        step = event.shiftKey ? 10 : 1
      const [horizontal, vertical] = offsets[event.key]
      selected.x = cl(+f2(before.x + horizontal * step), -100, 100)
      selected.y = cl(+f2(before.y + vertical * step), -100, 100)
      syncFields()
      commit(before)
    })
    activate(selected)
    {
      const dialog = $('#assetPicker'),
        query = $('#assetQuery'),
        list = $('#assetList')
      let choice
      function renderFiles() {
        const visible = resources.filter((resource) =>
          resource.path.toLowerCase().includes(query.value.trim().toLowerCase()),
        )
        if (!visible.includes(choice)) choice = visible[0]
        $('#useAsset').disabled = !choice
        list.replaceChildren()
        if (!choice) {
          const empty = document.createElement('p')
          empty.textContent = '没有匹配的项目文件'
          list.append(empty)
          return
        }
        visible.forEach((resource, index) => {
          const button = document.createElement('button')
          button.type = 'button'
          button.setAttribute('aria-pressed', choice === resource)
          button.innerHTML =
            '<svg class="art" aria-hidden="true"><use href="#' +
            resource.icon +
            '"/></svg>' +
            resource.name +
            '.svg<small>res://' +
            resource.folder +
            '/</small>'
          button.onclick = () => {
            choice = resource
            choose(Array.from(list.children), index)
          }
          button.ondblclick = () => $('#useAsset').click()
          list.append(button)
        })
      }
      listen('#pickFile', () => {
        choice = selected
        query.value = ''
        renderFiles()
        dialog.showModal()
        query.focus()
      })
      query.oninput = renderFiles
      listen('#closeAssets', () => dialog.close())
      dialog.querySelector('form').onsubmit = (event) => {
        event.preventDefault()
        if (!choice) return
        dialog.close()
        goKit('编辑器')
        if ($('#fileQuery').value) {
          $('#fileQuery').value = ''
          drawFiles()
        }
        if ($('#sceneQuery').value) {
          $('#sceneQuery').value = ''
          drawScene()
        }
        activate(choice)
        log('打开 ' + choice.path)
      }
    }
    log('Mors 示例项目已就绪 · 仅在当前页面保留修改')
    log('已载入 ' + resources.length + ' 个资源')
    log('打开 ' + selected.path)
  }

  {
    const tracks = [
      { label: '位置 X', unit: 'px', icon: 'arrow', color: '#9c94ff', min: -120, max: 120, base: 0 },
      { label: '位置 Y', unit: 'px', icon: 'mWave', color: '#73dfdc', min: -80, max: 80, base: 0 },
      { label: '旋转', unit: '°', icon: 'mSpin', color: '#ffc18a', min: -720, max: 720, base: 0 },
      { label: '缩放', unit: '%', icon: 'mGrow', color: '#f89cbf', min: 10, max: 200, base: 100 },
      { label: '不透明度', unit: '%', icon: 'eyeOpen', color: '#8bbaff', min: 0, max: 100, base: 100 },
    ]
    const icon = (name) => '<svg class="sym" aria-hidden="true"><use href="#' + name + '"/></svg>'
    const studio = $('#motion'),
      actor = $('#mActor'),
      board = $('#board'),
      wires = $('#wires'),
      target = $('#mTarget')
    const pack = (name, duration, glyph, color, left, top, values) => ({
      name,
      duration,
      glyph,
      color,
      left,
      top,
      lanes: values.map((series) => ({
        on: true,
        ease: 'smooth',
        keys: series.map((value, index) => [index / (series.length - 1), value]),
      })),
    })
    let project = {
      clips: [
        pack('悬浮', 3, 'mWave', '#b3a4ff', 235, 120, [
          [0, -14, 0, 14, 0],
          [2, -24, 2, 14, 2],
          [-6, 7, -6],
          [100, 110, 100, 94, 100],
          [100, 84, 100],
        ]),
        pack('蓄能', 2, 'bolt', '#78e6d5', 470, 55, [
          [0, 0, -4, 5, 0],
          [6, 22, -12],
          [-6, 12, -18, 0],
          [100, 78, 138],
          [100, 75, 100, 82, 100],
        ]),
        pack('跃迁', 1.6, 'mJump', '#ffb78d', 740, 120, [
          [0, 45, 0, -45, 0],
          [-12, -62, -44, 16, 3],
          [0, 180, 360],
          [138, 96, 72, 114, 100],
          [100, 55, 100],
        ]),
        pack('回落', 2.4, 'mSpin', '#f9a0ca', 470, 184, [
          [0, -18, 0],
          [3, 32, -10, 8, 2],
          [0, -14, 12, -6],
          [100, 78, 112, 95, 100],
          [100, 78, 100],
        ]),
      ],
      edges: [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
      ].map(([from, to]) => ({ from, to, blend: 0.35, auto: true })),
      start: 0,
    }
    const activeClip = () => project.clips[clipIndex]
    const activeLane = () => activeClip().lanes[laneIndex]
    const past = [],
      future = []
    let clipIndex = 0,
      laneIndex = 1,
      position = 0,
      selectedKey = -1,
      playing = !reduce,
      inView = false,
      tree = false
    let pickedEdge = 0,
      connect = false,
      source = null,
      blend = null,
      dragKey = null,
      objectDrag = null,
      nodeDrag = null
    let lastPress = null,
      frameToken = '',
      needleProgress = null,
      graphSize = 900
    const values = tracks.map((track) => track.base)
    const escName = (name) =>
      name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const frames = () => Math.round(activeClip().duration * 30)
    const snap = (value) =>
      cl(pressed($('#mSnap')) ? Math.round(value * frames()) / frames() : value, 0, 1)
    const spaceIcon = (playing) => icon(playing ? 'pause' : 'play')
    const formatTime = (seconds) => seconds.toFixed(2)
    const ease = (ratio, mode) =>
      mode === 'step' ? 0 : mode === 'linear' ? ratio : ratio * ratio * (3 - 2 * ratio)
    function sample(lane, time, base) {
      const keys = lane.keys
      if (!lane.on || !keys.length) return base
      if (time <= keys[0][0]) return keys[0][1]
      for (let index = 1; index < keys.length; index++) {
        const [end, next] = keys[index]
        if (time >= end) continue
        const [start, prev] = keys[index - 1]
        return prev + (next - prev) * ease((time - start) / (end - start), lane.ease)
      }
      return keys.at(-1)[1]
    }
    function saveEdit() {
      past.push({ project: structuredClone(project), clipIndex, laneIndex, position, pickedEdge })
      if (past.length > 60) past.shift()
      future.length = 0
      historyButtons()
    }
    function historyButtons() {
      $('#mUndo').disabled = !past.length
      $('#mRedo').disabled = !future.length
    }
    function restore(stack, other) {
      if (!stack.length) return
      other.push({ project, clipIndex, laneIndex, position, pickedEdge })
      ;({ project, clipIndex, laneIndex, position, pickedEdge } = stack.pop())
      resetInteraction()
      setPlaying(false)
      build()
    }
    function resetInteraction() {
      blend = null
      selectedKey = -1
      source = null
      connect = false
      dragKey = null
      objectDrag = null
      nodeDrag = null
    }
    function setPlaying(value) {
      playing = value
      studio.classList.toggle('resting', !inView || !playing)
      if (value && position >= 1) position = 0
      $('#mPlay').innerHTML = spaceIcon(value)
      $('#mPlay').setAttribute('aria-label', value ? '暂停' : '播放')
      if (value && inView) wake(animator)
      if (!value) wires.querySelectorAll('.flow').forEach((line) => line.classList.remove('flow'))
    }
    function jump(time) {
      if (playing) setPlaying(false)
      blend = null
      position = cl(time, 0, 1)
      drawFrame()
    }
    function selectClip(index, cross = 0) {
      if (index < 0 || index >= project.clips.length) return
      blend = cross > 0 ? { from: values.slice(), total: cross, elapsed: 0 } : null
      if (blend)
        blend.from[2] +=
          360 * Math.round((sample(project.clips[index].lanes[2], 0, 0) - blend.from[2]) / 360)
      clipIndex = index
      position = 0
      selectedKey = -1
      if (tree) {
        const next = project.edges.findIndex((edge) => edge.from === index && edge.auto)
        const any = project.edges.findIndex((edge) => edge.from === index)
        pickedEdge = next >= 0 ? next : any
      }
      if (
        tree &&
        project.clips.length === nodes.children.length - 1 &&
        !connect &&
        nodes.querySelector('.active') &&
        !nodes.querySelector('.source')
      ) {
        for (const item of nodes.querySelectorAll('[data-node]')) {
          const active = Number(item.dataset.node) === clipIndex
          item.classList.toggle('active', active)
          item.setAttribute('aria-pressed', active)
          if (active) needleProgress = item.querySelector('i')
          else item.querySelector('i').style.transform = 'scaleX(0)'
        }
        all('.clipItem').forEach((item, i) => item.setAttribute('aria-pressed', i === clipIndex))
        setClipLabels()
        for (const link of wires.querySelectorAll('[data-edge]'))
          link.classList.toggle('selected', Number(link.dataset.edge) === pickedEdge)
        $('#dropWire').disabled = pickedEdge < 0
        $('#wireMode').setAttribute('aria-pressed', 'false')
        renderEdgePanel()
        drawFrame()
      } else build()
    }
    function chooseState(index) {
      if (connect) {
        if (source === null) {
          source = index
          renderBoard()
          return
        }
        if (source === index) {
          toast('请选择另一个状态')
          return
        }
        const duplicate = project.edges.findIndex((edge) => edge.from === source && edge.to === index)
        if (duplicate < 0) {
          saveEdit()
          project.edges.push({
            from: source,
            to: index,
            auto: !project.edges.some((edge) => edge.from === source && edge.auto),
            blend: 0.35,
          })
          pickedEdge = project.edges.length - 1
        } else pickedEdge = duplicate
        connect = false
        source = null
        renderBoard()
        renderEdgePanel()
        return
      }
      const edge = project.edges.find((item) => item.from === clipIndex && item.to === index)
      selectClip(index, tree && playing ? (edge?.blend ?? 0.2) : 0)
    }
    const timeReadout = $('#mClock'),
      frameReadout = $('#frameIndex'),
      shadow = $('#castShadow'),
      needle = $('#needle')
    let propFields = [],
      keyButtons = [],
      motionKey = null
    let previewValue = null
    function drawFrame() {
      const clip = activeClip()
      const weight = blend ? ease(cl(blend.elapsed / blend.total, 0, 1), 'smooth') : 1
      for (let index = 0; index < tracks.length; index++) {
        const lane = clip.lanes[index]
        const result = sample(lane, position, tracks[index].base)
        values[index] = blend ? blend.from[index] * (1 - weight) + result * weight : result
      }
      if (previewValue) values[previewValue.index] = previewValue.value
      const [horizontal, vertical, rotation, scale, opacity] = values
      actor.style.transform =
        'translate3d(' +
        f2(horizontal) +
        'px,' +
        f2(vertical) +
        'px,0) rotate(' +
        f2(rotation) +
        'deg) scale(' +
        f3(scale / 100) +
        ')'
      actor.style.opacity = f3(opacity / 100)
      shadow.style.transform =
        'translateX(' +
        f2(horizontal) +
        'px) scaleX(' +
        f3((cl((vertical + 120) / 130, 0.25, 1.35) * scale) / 100) +
        ')'
      shadow.style.opacity = f3(opacity / 135)
      if (!tree) needle.style.transform = 'translate3d(' + f3(position * 100) + '%,0,0)'
      if (needleProgress) needleProgress.style.transform = 'scaleX(' + f3(position) + ')'
      const currentFrame = Math.round(position * frames())
      const frame = clipIndex + '-' + currentFrame
      if (frame !== frameToken || !playing) {
        frameToken = frame
        if (!tree && motionKey) motionKey.setAttribute('aria-valuenow', currentFrame)
        const secondsText = formatTime(position * clip.duration),
          frameText = String(currentFrame).padStart(3, '0')
        if (timeReadout !== document.activeElement && timeReadout.value !== secondsText)
          timeReadout.value = secondsText
        if (frameReadout !== document.activeElement && frameReadout.value !== frameText)
          frameReadout.value = frameText
        if (!tree)
          propFields.forEach((field, index) => {
            const next = String(+f2(values[index]))
            if ((playing || field !== document.activeElement) && field.value !== next) field.value = next
            const active = clip.lanes[index].keys.some(
              (key) => Math.abs(key[0] - position) < 0.45 / frames(),
            )
            keyButtons[index].classList.toggle('active', active)
          })
      }
    }
    const animator = {
      step(delta) {
        if (AP.covered || !playing || !inView || studio.hidden) return false
        if (nodeDrag) return true
        const elapsed = delta * Number($('#mSpeed').value)
        if (blend) {
          blend.elapsed += elapsed
          if (blend.elapsed >= blend.total) blend = null
        }
        position += elapsed / activeClip().duration
        if (position >= 1) {
          const extra = (position - 1) * activeClip().duration
          position = 1
          drawFrame()
          const edge =
            tree &&
            pressed($('#autoState')) &&
            project.edges.find((link) => link.from === clipIndex && link.auto)
          if (edge) {
            const outgoing = project.edges.indexOf(edge)
            selectClip(edge.to, edge.blend)
            const wire = wires.querySelector('[data-edge="' + outgoing + '"]')
            if (wire && edge.blend) {
              wire.classList.add('flow')
              setTimeout(
                () => wire.classList.remove('flow'),
                (edge.blend * 1000) / Number($('#mSpeed').value),
              )
            }
            position = extra / activeClip().duration
          } else if (pressed($('#mRepeat'))) position = extra / activeClip().duration
          else setPlaying(false)
        }
        drawFrame()
        return playing && inView
      },
    }
    const visibility = new IntersectionObserver((entries) => {
      inView = entries.at(-1).isIntersecting
      studio.classList.toggle('resting', !inView || !playing)
      if (inView && playing) wake(animator)
    })
    visibility.observe($('#motionScene'))
    const modalObserver = new MutationObserver(() => {
      const covered = !!$('dialog[open]')
      if (covered === AP.covered) return
      AP.covered = covered
      document.body.classList.toggle('still', covered || !AP.on)
      for (const p of AP.list) p.update()
      if (!covered) {
        if (playing && inView) wake(animator)
        if (manual && remaining) wake(cooldown)
      }
    })
    for (const el of all('dialog'))
      modalObserver.observe(el, { attributes: true, attributeFilter: ['open'] })
    function refreshClips() {
      $('#clips').innerHTML = project.clips
        .map(
          (clip, index) =>
            '<button class="clipItem" style="--tone:' +
            clip.color +
            '" aria-pressed="' +
            (index === clipIndex) +
            '">' +
            icon(clip.glyph) +
            '<span>' +
            escName(clip.name) +
            '</span><small>' +
            formatTime(clip.duration) +
            's</small></button>',
        )
        .join('')
      all('.clipItem').forEach((button, index) =>
        button.addEventListener('click', () => chooseState(index)),
      )
      $('#clipCount').textContent = String(project.clips.length).padStart(2, '0')
      setClipLabels()
    }
    function setClipLabels() {
      $('#mLength').value = activeClip().duration
      $('#mDuration').value = formatTime(activeClip().duration)
      timeReadout.max = activeClip().duration
      frameReadout.max = frames()
      $('#frameTotal').textContent = frames()
      const name = $('#liveName')
      name.textContent = activeClip().name
      name.style.setProperty('--tone', activeClip().color)
    }
    function setKey(index, amount, time = position) {
      const lane = activeClip().lanes[index]
      const keys = lane.keys
      const point = keys.some((key) => Math.abs(key[0] - time) < 0.0005) ? time : snap(time)
      const close = keys.findIndex((key) => Math.abs(key[0] - point) < 0.0005)
      const key = [point, cl(+f2(amount), tracks[index].min, tracks[index].max)]
      if (close >= 0) keys[close] = key
      else keys.push(key)
      lane.on = true
      keys.sort((first, second) => first[0] - second[0])
      position = point
      laneIndex = index
      selectedKey = keys.indexOf(key)
    }
    function insert(index, amount = values[index]) {
      jump(position)
      saveEdit()
      setKey(index, amount)
      renderTimeline()
      drawFrame()
    }
    function deleteKey() {
      if (selectedKey < 0 || !activeLane().keys[selectedKey]) return
      jump(position)
      saveEdit()
      activeLane().keys.splice(selectedKey, 1)
      selectedKey = -1
      renderTimeline()
      drawFrame()
    }
    function initProps() {
      $('#mProperties').innerHTML =
        tracks
          .map(
            (track, index) =>
              '<div class="mRow" style="--tone:' +
              track.color +
              '">' +
              icon(track.icon) +
              '<label for="param' +
              index +
              '">' +
              track.label +
              ' <small>' +
              track.unit +
              '</small></label><input class="morsField compact" id="param' +
              index +
              '" type="number" min="' +
              track.min +
              '" max="' +
              track.max +
              '"><button class="morsButton compact quiet iconOnly keyAdd" title="插入' +
              track.label +
              '关键帧" aria-label="插入' +
              track.label +
              '关键帧">' +
              icon('mKey') +
              '</button></div>',
          )
          .join('') +
        '<div class="mRow"><label for="easeMode" id="easeLabel"></label><select class="morsField compact" id="easeMode"><option value="smooth">平滑</option><option value="linear">线性</option><option value="step">阶梯</option></select></div>'
      propFields = all('#mProperties input')
      keyButtons = all('.keyAdd')
      propFields.forEach((field, index) => {
        MorsUI.bindNumber(field, {
          size: 'compact',
          precision: 2,
          dragLabel: field.labels[0],
          onGrab: () => jump(position),
          onEdit(e) {
            if (e.phase === 'update') {
              previewValue = { index, value: e.value }
              drawFrame()
            }
          },
          onCancel() {
            previewValue = null
            drawFrame()
          },
        })
        field.addEventListener('focus', () => {
          jump(position)
          if (index !== laneIndex) {
            laneIndex = index
            selectedKey = -1
            renderTimeline()
          }
        })
        field.addEventListener('change', () => {
          previewValue = null
          if (Number.isFinite(field.valueAsNumber)) insert(index, field.valueAsNumber)
          field.value = +f2(values[index])
        })
        field.addEventListener('keydown', (event) => {
          if (event.key === 'Enter') field.blur()
        })
        keyButtons[index].addEventListener('click', () => insert(index))
      })
      $('#easeMode').addEventListener('change', (event) => {
        saveEdit()
        activeLane().ease = event.target.value
        renderTimeline()
        drawFrame()
      })
    }
    function curve(lane, index) {
      if (!lane.keys.length) return ''
      const levels = lane.keys.map((key) => key[1])
      const low = Math.min(...levels),
        high = Math.max(...levels)
      const height = (amount) => (high === low ? 18 : 27 - ((amount - low) / (high - low)) * 18)
      const points = [0, 1, ...lane.keys.map((key) => key[0])]
      for (let step = 1; step < 120; step++) points.push(step / 120)
      if (lane.ease === 'step')
        for (const key of lane.keys) if (key[0] > 0) points.push(key[0] - 0.00001)
      const path = points
        .sort((first, second) => first - second)
        .map((point) => f2(point * 1000) + ',' + f2(height(sample(lane, point, tracks[index].base))))
        .join(' ')
      return (
        '<svg viewBox="0 0 1000 36" preserveAspectRatio="none" aria-hidden="true"><polygon points="0,36 ' +
        path +
        ' 1000,36" fill="currentColor" opacity=".055"/><polyline points="' +
        path +
        '" fill="none" stroke="currentColor" opacity=".72" stroke-width="1.45" vector-effect="non-scaling-stroke"/></svg>'
      )
    }
    function railContent(index) {
      const lane = activeClip().lanes[index]
      const heights = lane.keys.map((key) => key[1]),
        min = Math.min(...heights),
        max = Math.max(...heights)
      const curves = pressed($('#mCurves'))
      return (
        (curves ? curve(lane, index) : '') +
        lane.keys
          .map(([time, amount], keyIndex) => {
            const top = curves && max > min ? 75 - ((amount - min) / (max - min)) * 50 : 50
            const label =
              tracks[index].label +
              ' · ' +
              formatTime(time * activeClip().duration) +
              ' s · ' +
              amount +
              tracks[index].unit
            return (
              '<button class="keyDot" data-key="' +
              keyIndex +
              '" aria-label="' +
              label +
              '" title="' +
              label +
              '" aria-pressed="' +
              (index === laneIndex && keyIndex === selectedKey) +
              '" style="left:' +
              time * 100 +
              '%;top:' +
              top +
              '%"></button>'
            )
          })
          .join('')
      )
    }
    function renderTimeline() {
      let ticks = ''
      for (let tick = 0; tick <= 8; tick++)
        ticks +=
          '<span style="left:' +
          tick * 12.5 +
          '%">' +
          formatTime((tick / 8) * activeClip().duration) +
          '</span>'
      const ruler =
        '<div class="lane"><div class="timeLabel"><small>属性轨道</small></div><div class="rail ruler" role="slider" tabindex="0" aria-label="播放位置" aria-valuemin="0" aria-valuemax="' +
        frames() +
        '">' +
        ticks +
        '</div></div>'
      $('#lanes').innerHTML =
        ruler +
        activeClip()
          .lanes.map((lane, index) => {
            const track = tracks[index]
            return (
              '<div class="lane ' +
              (index === laneIndex ? 'chosen ' : '') +
              (lane.on ? '' : 'muted') +
              '" data-track="' +
              index +
              '" style="--tone:' +
              track.color +
              '"><div class="timeLabel"><button class="morsButton compact quiet trackName">' +
              icon(track.icon) +
              track.label +
              '</button><button class="morsButton compact quiet iconOnly enableLane" title="启用或禁用轨道" aria-label="启用' +
              track.label +
              '" aria-pressed="' +
              lane.on +
              '">' +
              icon(lane.on ? 'eyeOpen' : 'eyeOff') +
              '</button></div><div class="rail">' +
              railContent(index) +
              '</div></div>'
            )
          })
          .join('')
      $('#easeLabel').textContent = tracks[laneIndex].label + ' · 插值'
      $('#easeMode').value = activeLane().ease
      $('#keyCount').textContent =
        activeClip().lanes.reduce((count, lane) => count + lane.keys.length, 0) + ' KEYS'
      $('#mRemoveKey').disabled = selectedKey < 0
      $('#timeHelp').textContent =
        selectedKey < 0
          ? '拖动标尺预览 · 双击轨道插帧 · 拖动菱形调整时间'
          : tracks[laneIndex].label +
            '   ' +
            activeLane().keys[selectedKey][1] +
            tracks[laneIndex].unit +
            '  ·  ' +
            formatTime(activeLane().keys[selectedKey][0] * activeClip().duration) +
            ' s  ·  Delete 删除关键帧'
      if (!keyPreview.closest('.cell').hidden) studioPreview()
      motionKey = $('.ruler')
      motionKey.setAttribute('aria-valuenow', Math.round(position * frames()))
    }
    const keyPreview = $('#keyPreview')
    studioPreview = () => {
      $('#keySampleName').textContent = activeClip().name + ' · ' + tracks[laneIndex].label
      keyPreview.innerHTML =
        '<div class="rail" style="--tone:' +
        tracks[laneIndex].color +
        '">' +
        railContent(laneIndex) +
        '</div>'
    }
    listen('#openLane', () => {
      goKit('动画')
      mode(false)
    })
    keyPreview.addEventListener('click', (event) => {
      const key = event.target.closest('[data-key]')
      if (!key) return
      goKit('动画')
      mode(false)
      selectedKey = Number(key.dataset.key)
      jump(activeLane().keys[selectedKey][0])
      renderTimeline()
    })
    const lanes = $('#lanes')
    function fromPointer(event, bounds) {
      return snap((event.clientX - bounds.left) / bounds.width)
    }
    lanes.addEventListener('pointerdown', (event) => {
      if (event.button) return
      const rail = event.target.closest('.rail')
      if (!rail) return
      const row = rail.closest('.lane'),
        key = event.target.closest('.keyDot')
      if (row.hasAttribute('data-track')) laneIndex = Number(row.dataset.track)
      selectedKey = key ? Number(key.dataset.key) : -1
      const bounds = rail.getBoundingClientRect()
      dragKey = { pointer: event.pointerId, bounds, start: event.clientX, moved: false, rail }
      lanes.setPointerCapture(event.pointerId)
      jump(key ? activeLane().keys[selectedKey][0] : fromPointer(event, bounds))
      const previous = lastPress
      lastPress =
        !key && row.hasAttribute('data-track')
          ? { time: now(), x: event.clientX, lane: laneIndex }
          : null
      if (
        lastPress &&
        previous &&
        now() - previous.time < 350 &&
        Math.abs(previous.x - event.clientX) < 5 &&
        previous.lane === laneIndex
      ) {
        lastPress = null
        dragKey = null
        insert(laneIndex)
      }
    })
    lanes.addEventListener('pointermove', (event) => {
      if (dragKey?.pointer !== event.pointerId) return
      const next = fromPointer(event, dragKey.bounds)
      if (selectedKey >= 0) {
        if (!dragKey.moved && Math.abs(event.clientX - dragKey.start) < 3) return
        if (!dragKey.moved) {
          saveEdit()
          dragKey.moved = true
        }
        const keys = activeLane().keys
        const gap = pressed($('#mSnap')) ? 1 / frames() : 0.001
        const minimum = selectedKey > 0 ? keys[selectedKey - 1][0] + gap : 0
        const maximum = selectedKey < keys.length - 1 ? keys[selectedKey + 1][0] - gap : 1
        if (minimum > maximum) return
        position = cl(next, minimum, maximum)
        keys[selectedKey][0] = position
        dragKey.rail.innerHTML = railContent(laneIndex)
      } else position = next
      drawFrame()
    })
    lanes.addEventListener('lostpointercapture', (event) => {
      if (event.pointerId !== dragKey?.pointer) return
      dragKey = null
      renderTimeline()
    })
    lanes.addEventListener('click', (event) => {
      const row = event.target.closest('[data-track]')
      if (!row) return
      const index = Number(row.dataset.track)
      if (event.target.closest('.enableLane')) {
        const lane = activeClip().lanes[index]
        saveEdit()
        lane.on = !lane.on
        renderTimeline()
        drawFrame()
      } else if (event.target.closest('.trackName')) {
        laneIndex = index
        selectedKey = -1
        renderTimeline()
      } else if (event.detail === 0 && event.target.closest('.keyDot')) {
        laneIndex = index
        selectedKey = Number(event.target.closest('.keyDot').dataset.key)
        jump(activeLane().keys[selectedKey][0])
        renderTimeline()
      }
    })
    lanes.addEventListener('keydown', (event) => {
      if (
        !event.target.matches('.ruler') ||
        !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)
      )
        return
      event.preventDefault()
      jump(
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? 1
            : position + (event.key === 'ArrowLeft' ? -1 : 1) / frames(),
      )
      event.target.setAttribute('aria-valuenow', Math.round(position * frames()))
    })
    function seekKey(direction) {
      const times = activeClip().lanes.flatMap((lane) => lane.keys.map((key) => key[0]))
      selectedKey = -1
      jump(
        direction > 0
          ? Math.min(1, ...times.filter((time) => time > position + 0.0001))
          : Math.max(0, ...times.filter((time) => time < position - 0.0001)),
      )
      if (!tree) renderTimeline()
    }
    const toggle = (button) => {
      const next = !pressed(button)
      button.setAttribute('aria-pressed', next)
      return next
    }
    let compact = false
    const nodeX = (clip) =>
      compact ? cl((clip.left - 235) * 1.2 + 150, 110, graphSize - 110) : clip.left
    function drawWires() {
      if (!tree || !board.clientWidth) return
      const factor = board.clientWidth / graphSize
      const pathFor = (from, to, index) => {
        const a = project.clips[from],
          b = project.clips[to]
        const x = a ? nodeX(a) * factor : (compact ? 150 : 54) * factor,
          y = a ? a.top : 120
        const end = nodeX(b) * factor,
          dir = x > end ? -1 : 1
        const half = compact ? 39 : 69
        if (!a && compact) {
          const ey = b.top - 27
          return (
            '<path d="M' +
            x +
            ' 41 C' +
            x +
            ' 70 ' +
            end +
            ' ' +
            (ey - 44) +
            ' ' +
            end +
            ' ' +
            ey +
            '" stroke="#82e0b8" fill="none" stroke-width="1.8"/>'
          )
        }
        const x1 = x + (a ? half : 36) * dir,
          x2 = end - half * dir,
          y2 = b.top
        const bend = cl(Math.abs(x2 - x1) * 0.48, compact ? 10 : 32, 145) * dir
        const offset = project.edges.some((link) => link.to === from && link.from === to) ? dir * 22 : 0
        const d =
          'M' +
          x1 +
          ' ' +
          y +
          ' C' +
          (x1 + bend) +
          ' ' +
          (y + offset) +
          ' ' +
          (x2 - bend) +
          ' ' +
          (y2 + offset) +
          ' ' +
          x2 +
          ' ' +
          y2
        const angle = (Math.atan2(y2 - y, x2 - x1 - bend) * 180) / Math.PI
        const arrow =
          '<path d="M-5 -5 5 0 -5 5Z" transform="translate(' +
          (x1 + x2) / 2 +
          ' ' +
          ((y + y2) / 2 + offset * 0.75) +
          ') rotate(' +
          angle +
          ')" fill="currentColor" stroke="currentColor"/>'
        if (!a)
          return (
            '<g color="#82e0b8"><path d="' +
            d +
            '" stroke="currentColor" stroke-width="1.8" fill="none"/>' +
            arrow +
            '</g>'
          )
        const edge = project.edges[index]
        return (
          '<g class="edgeLink ' +
          (pickedEdge === index ? 'selected' : '') +
          '" role="button" aria-label="' +
          escName(a.name + ' → ' + b.name).replaceAll('"', '&quot;') +
          '" tabindex="0" data-edge="' +
          index +
          '"><path class="wire" d="' +
          d +
          '" fill="none" ' +
          (edge.auto ? '' : 'stroke-dasharray="4 5"') +
          '/>' +
          arrow +
          '<path d="' +
          d +
          '" stroke="transparent" stroke-width="19" fill="none"/></g>'
        )
      }
      wires.innerHTML =
        pathFor(-1, project.start, -1) +
        project.edges.map((edge, index) => pathFor(edge.from, edge.to, index)).join('')
    }
    function renderBoard() {
      graphSize = 900 + Math.ceil((project.clips.length - 4) / 2) * 235
      compact = board.parentElement.clientWidth < 810
      board.classList.toggle('compact', compact)
      board.style.minWidth = Math.round(graphSize * (compact ? 0.39 : 0.9)) + 'px'
      $('#stateNodes').innerHTML =
        '<button class="stateNode startNode" title="从初始状态播放" style="left:' +
        (compact ? 15000 : 5400) / graphSize +
        '%;top:' +
        (compact ? 27 : 120) +
        'px">Start</button>' +
        project.clips
          .map(
            (clip, index) =>
              '<button class="stateNode ' +
              (index === clipIndex ? 'active ' : '') +
              (source === index ? 'source' : '') +
              '" data-node="' +
              index +
              '" aria-pressed="' +
              (clipIndex === index) +
              '" style="--tone:' +
              clip.color +
              ';left:' +
              (nodeX(clip) * 100) / graphSize +
              '%;top:' +
              clip.top +
              'px"><span class="nodeTitle">' +
              icon(clip.glyph) +
              '<span>' +
              escName(clip.name) +
              '</span></span><small>' +
              formatTime(clip.duration) +
              ' s</small><i></i></button>',
          )
          .join('')
      needleProgress = $('.stateNode.active i')
      needleProgress.style.transform = 'scaleX(' + f3(position) + ')'
      $('#wireMode').setAttribute('aria-pressed', connect)
      $('#stateHelp').textContent = connect
        ? source === null
          ? '选择起点状态 · Esc 取消'
          : '选择目标状态 · Esc 取消'
        : '点击状态预览 · 拖动调整布局 · 点击箭头编辑过渡'
      $('#wireCount').textContent = project.edges.length + ' LINKS'
      $('#dropWire').disabled = !project.edges[pickedEdge]
      drawWires()
    }
    function renderEdgePanel() {
      const panel = $('#mGraphProps'),
        edge = project.edges[pickedEdge]
      const name = (index) => escName(project.clips[index].name)
      const start =
        '<div class="mRow"><label for="startState">初始状态</label><select class="morsField compact" id="startState">' +
        project.clips
          .map(
            (clip, i) =>
              '<option value="' +
              i +
              '" ' +
              (i === project.start ? 'selected' : '') +
              '>' +
              name(i) +
              '</option>',
          )
          .join('') +
        '</select></div>'
      panel.innerHTML =
        (edge
          ? '<div id="wireSummary"><span>' +
            name(edge.from) +
            '</span>' +
            icon('arrow') +
            '<span>' +
            name(edge.to) +
            '</span></div>' +
            '<div class="mRow"><label for="mixTime">混合时长 · 秒</label><input class="morsField compact" id="mixTime" type="number" min="0" max="2" step=".05" value="' +
            edge.blend.toFixed(2) +
            '"></div>' +
            '<div class="mRow"><label for="switchType">切换方式</label><select class="morsField compact" id="switchType"><option value="auto">播放结束</option><option value="manual">手动触发</option></select></div>'
          : '') +
        start +
        '<p id="edgeNote">' +
        (!edge
          ? '点击连线编辑过渡，或用「连线」连接两个状态。'
          : edge.auto
            ? '启用自动切换后，当前状态播放结束时沿实线过渡。'
            : '虚线表示手动过渡。播放时点击目标状态即可触发。') +
        '</p>'
      $('#startState').onchange = (event) => {
        saveEdit()
        project.start = Number(event.target.value)
        drawWires()
      }
      if (!edge) return
      MorsUI.bindNumber($('#mixTime'), {
        size: 'compact',
        dragLabel: $('#mixTime').labels[0],
        step: 0.01,
        precision: 2,
        onGrab: () => setPlaying(false),
      })
      $('#mixTime').onchange = (event) => {
        const field = event.target
        if (Number.isFinite(field.valueAsNumber)) {
          saveEdit()
          edge.blend = cl(field.valueAsNumber, 0, 2)
        }
        field.value = edge.blend.toFixed(2)
      }
      $('#mixTime').onkeydown = (event) => {
        if (event.key === 'Enter') event.target.blur()
      }
      $('#switchType').value = edge.auto ? 'auto' : 'manual'
      $('#switchType').onchange = (event) => {
        saveEdit()
        edge.auto = event.target.value === 'auto'
        if (edge.auto)
          project.edges.forEach((link) => {
            if (link !== edge && link.from === edge.from) link.auto = false
          })
        drawWires()
        renderEdgePanel()
      }
    }
    $('#mGraphProps').addEventListener('focusin', () => setPlaying(false))
    function build() {
      $('#timePane').hidden = $('#mProperties').hidden = tree
      $('#treePane').hidden = $('#mGraphProps').hidden = !tree
      $('#toTime').setAttribute('aria-pressed', !tree)
      $('#toTree').setAttribute('aria-pressed', tree)
      $('#mPanelName').textContent = tree ? '状态转换' : '动画属性'
      $('#mLabel').textContent = tree ? 'Transition' : 'Transform'
      frameToken = ''
      needleProgress = null
      refreshClips()
      if (tree) {
        renderBoard()
        renderEdgePanel()
      } else renderTimeline()
      drawFrame()
      historyButtons()
    }
    function mode(next) {
      if (tree === next) return
      tree = next
      resetInteraction()
      if (tree) {
        const outgoing = project.edges.findIndex((edge) => edge.from === clipIndex && edge.auto)
        pickedEdge =
          outgoing >= 0 ? outgoing : project.edges.findIndex((edge) => edge.from === clipIndex)
      } else if (compact) board.parentElement.scrollLeft = 0
      build()
    }
    new ResizeObserver(() => {
      if (tree && board.parentElement.clientWidth) renderBoard()
    }).observe(board.parentElement)
    function pickWire(event) {
      const hit = event.target.closest('[data-edge]')
      if (!hit) return
      setPlaying(false)
      connect = false
      source = null
      pickedEdge = Number(hit.dataset.edge)
      renderBoard()
      renderEdgePanel()
    }
    wires.addEventListener('click', pickWire)
    wires.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        pickWire(event)
      }
    })
    const nodes = $('#stateNodes')
    nodes.addEventListener('pointerdown', (event) => {
      const hit = event.target.closest('[data-node]')
      if (!hit || event.button || connect) return
      const index = Number(hit.dataset.node),
        clip = project.clips[index]
      nodeDrag = {
        index,
        hit,
        x: event.clientX,
        y: event.clientY,
        left: clip.left,
        top: clip.top,
        moved: false,
        pointer: event.pointerId,
      }
      hit.setPointerCapture(event.pointerId)
    })
    nodes.addEventListener('pointermove', (event) => {
      if (nodeDrag?.pointer !== event.pointerId) return
      const { index, hit, x, y, left, top } = nodeDrag
      if (!nodeDrag.moved && Math.hypot(event.clientX - x, event.clientY - y) < 4) return
      if (!nodeDrag.moved) {
        setPlaying(false)
        saveEdit()
        nodeDrag.moved = true
      }
      const clip = project.clips[index]
      clip.left = cl(
        left + ((event.clientX - x) * graphSize) / board.clientWidth / (compact ? 1.2 : 1),
        compact ? 202 : 112,
        graphSize - 83,
      )
      clip.top = cl(top + event.clientY - y, 39, 202)
      hit.style.left = (nodeX(clip) * 100) / graphSize + '%'
      hit.style.top = clip.top + 'px'
      drawWires()
    })
    nodes.addEventListener('pointercancel', () => (nodeDrag = null))
    nodes.addEventListener('lostpointercapture', () => {
      const released = nodeDrag
      setTimeout(() => {
        if (released === nodeDrag) nodeDrag = null
      }, 0)
    })
    nodes.addEventListener('click', (event) => {
      const moved = nodeDrag?.moved
      nodeDrag = null
      if (moved && event.detail) return
      if (event.target.closest('.startNode')) {
        connect = false
        source = null
        selectClip(project.start)
        setPlaying(true)
        return
      }
      const hit = event.target.closest('[data-node]')
      if (hit) chooseState(Number(hit.dataset.node))
    })
    function wireMode() {
      setPlaying(false)
      source = null
      connect = !connect
      renderBoard()
    }
    function removeWire() {
      if (!project.edges[pickedEdge]) return
      setPlaying(false)
      saveEdit()
      project.edges.splice(pickedEdge, 1)
      pickedEdge = -1
      source = null
      connect = false
      renderBoard()
      renderEdgePanel()
    }
    listen('#autoState', (event) => toggle(event.currentTarget))
    listen('#wireMode', wireMode)
    listen('#dropWire', removeWire)
    listen('#mUndo', () => restore(past, future))
    listen('#mRedo', () => restore(future, past))
    listen('#toTree', () => mode(true))
    listen('#toTime', () => mode(false))
    listen('#mPrev', () => seekKey(-1))
    listen('#mNextKey', () => seekKey(1))
    function playPause() {
      if (connect) wireMode()
      setPlaying(!playing)
    }
    listen('#mPlay', playPause)
    listen('#mRepeat', (event) => toggle(event.currentTarget))
    listen('#mSnap', (event) => toggle(event.currentTarget))
    listen('#mCurves', (event) => {
      toggle(event.currentTarget)
      renderTimeline()
    })
    listen('#mRemoveKey', deleteKey)
    listen('#mAddKey', () => insert(laneIndex))
    listen('#mGrid', (event) => $('#motionGrid').classList.toggle('off', !toggle(event.currentTarget)))
    const lengthField = $('#mLength'),
      durationField = $('#mDuration')
    for (const field of [lengthField, durationField]) {
      const mirror = field === lengthField ? durationField : lengthField
      MorsUI.bindNumber(field, {
        size: 'compact',
        step: 0.01,
        precision: 2,
        inline: field === durationField,
        dragLabel: field.labels[0],
        onGrab: () => setPlaying(false),
        onChange: (value) => {
          mirror.value = formatTime(value)
        },
        onCommit: (value) => {
          if (value === activeClip().duration) return
          saveEdit()
          activeClip().duration = value
          build()
        },
      })
      field.onfocus = () => setPlaying(false)
    }
    for (const field of [timeReadout, frameReadout]) {
      const seconds = field === timeReadout
      let start = 0
      const pause = () => {
        setPlaying(false)
        start = position
      }
      MorsUI.bindNumber(field, {
        size: 'compact',
        inline: true,
        step: seconds ? 0.01 : 1,
        precision: seconds ? 2 : 0,
        onGrab: pause,
        onChange: (value) => jump(value / (seconds ? activeClip().duration : frames())),
        onCancel: () => jump(start),
      })
      field.addEventListener('focus', pause)
      field.addEventListener('blur', drawFrame)
    }
    target.onchange = () => actor.querySelector('use').setAttribute('href', '#' + target.value)
    listen('#openMotion', () => {
      target.value = $('#sprite use').getAttribute('href').slice(1)
      target.onchange()
      goKit('动画')
    })
    actor.addEventListener('pointerdown', (event) => {
      if (event.button) return
      if (tree) mode(false)
      jump(position)
      objectDrag = {
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        origin: values.slice(),
        moved: false,
      }
      actor.setPointerCapture(event.pointerId)
    })
    actor.addEventListener('pointermove', (event) => {
      if (objectDrag?.pointer !== event.pointerId) return
      const dx = event.clientX - objectDrag.x,
        dy = event.clientY - objectDrag.y
      if (!objectDrag.moved && Math.hypot(dx, dy) < 3) return
      if (!objectDrag.moved) {
        saveEdit()
        objectDrag.moved = true
      }
      setKey(0, objectDrag.origin[0] + dx)
      setKey(1, objectDrag.origin[1] + dy)
      for (let index = 0; index < 2; index++)
        lanes.querySelector('[data-track="' + index + '"] .rail').innerHTML = railContent(index)
      drawFrame()
    })
    actor.addEventListener('lostpointercapture', () => {
      if (objectDrag?.moved) renderTimeline()
      objectDrag = null
    })
    const dialog = $('#clipDialog'),
      nameField = $('#clipName')
    listen('#mCreate', () => {
      setPlaying(false)
      nameField.value = ''
      nameField.setCustomValidity('')
      dialog.showModal()
      nameField.focus()
    })
    listen('#cancelClip', () => dialog.close())
    nameField.oninput = () => nameField.setCustomValidity('')
    $('#clipForm').onsubmit = (event) => {
      event.preventDefault()
      const name = nameField.value.trim()
      if (!name || project.clips.some((clip) => clip.name === name)) {
        nameField.setCustomValidity(!name ? '请输入名称' : '已有同名片段')
        nameField.reportValidity()
        return
      }
      saveEdit()
      const clip = structuredClone(activeClip()),
        extra = project.clips.length - 4
      clip.name = name
      clip.left = 970 + 235 * Math.floor(extra / 2)
      clip.top = extra % 2 ? 177 : 62
      clip.color = ['#92c5ff', '#ffce85', '#9aebba'][extra % 3]
      if ($('#clipSource').value === 'blank')
        clip.lanes.forEach((lane) => {
          lane.keys = []
          lane.on = true
        })
      project.clips.push(clip)
      dialog.close()
      resetInteraction()
      selectClip(project.clips.length - 1)
      const list = $('#clips')
      list.scrollTop = list.scrollHeight
      list.scrollLeft = list.scrollWidth
      if (tree) board.parentElement.scrollLeft = board.scrollWidth
    }
    listen('#mExport', () => {
      const data = {
        fps: 30,
        target: target.value,
        tracks: tracks.map((track) => track.label),
        timeUnit: 'normalized',
        ...project,
      }
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      )
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'mors-animation.json'
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    })
    document.addEventListener('keydown', (event) => {
      if (
        event.defaultPrevented ||
        (!inView && !studio.contains(event.target)) ||
        studio.hidden ||
        document.querySelector('dialog[open]') ||
        event.target.closest('input,textarea,select,[contenteditable]')
      )
        return
      if (!studio.contains(event.target) && !document.body.classList.contains('inMotion')) return
      if (event.key === 'Escape' && connect) wireMode()
      else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) restore(future, past)
        else restore(past, future)
      } else if (event.code === 'Space' && !event.repeat && !event.target.closest('button')) {
        event.preventDefault()
        playPause()
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        if (tree) removeWire()
        else deleteKey()
      }
    })
    studio.addEventListener('demochange', (event) => setPlaying(event.detail))
    initProps()
    build()
    setPlaying(playing)
  }

  /* pause everything that is off-screen */
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const p = entry.target._p
      entry.target.classList.toggle('off', !entry.isIntersecting)
      if (!p || p.vis === entry.isIntersecting) continue
      p.vis = entry.isIntersecting
      p.update()
      if (p.vis && manual && p === skill.closest('.cell')._p) wake(cooldown)
    }
  })
  gallery.forEach((cell) => io.observe(cell))

  /* autoplay toggle */
  const btn = $('#auto')
  function setAuto(v) {
    AP.on = v
    if (!document.body.classList.contains('inMotion'))
      $('#motion').dispatchEvent(new CustomEvent('demochange', { detail: v }))
    btn.setAttribute('aria-pressed', v)
    btn.querySelector('b').textContent = v ? '暂停演示' : '开始演示'
    document.body.classList.toggle('still', !v || AP.covered)
    for (const p of AP.list) p.update()
  }
  btn.addEventListener('click', () => setAuto(!AP.on))
  setAuto(AP.on)
})()

if (['editor', 'animation', 'states'].includes(location.hash.slice(1))) {
  const name = location.hash === '#editor' ? '编辑器' : '动画'
  document.querySelectorAll('.filter').forEach((item) => {
    if (item.textContent === name) item.click()
  })
  if (location.hash === '#states') document.getElementById('toTree').click()
}
