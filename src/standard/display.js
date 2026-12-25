import { msg } from './locale.js'
import { element, icon, size, svgNS } from '../core.js'
import { button } from './controls.js'

function labelNode(tag, cls, opt) {
  const el = size(element(tag, cls), opt)
  el.append(opt.text ?? '')
  if (opt.tone) el.dataset.tone = opt.tone
  return el
}
export function text(opt = {}) {
  const el = labelNode('span', 'morsText', opt)
  if (opt.weight) el.style.fontWeight = opt.weight
  if (opt.align) el.style.textAlign = opt.align
  return el
}
export function badge(opt = {}) {
  return labelNode('span', 'morsBadge', opt)
}
export function kbd(key) {
  return labelNode('kbd', 'morsKbd', { text: key })
}
export function tag(opt = {}) {
  const el = labelNode('span', 'morsTag', opt)
  if (opt.color) el.style.setProperty('--tag-color', opt.color)
  if (opt.onRemove)
    el.append(
      button({
        tone: 'quiet',
        iconOnly: true,
        icon: 'close',
        label: msg('removeName') + opt.text,
        size: 'compact',
        onClick: () => opt.onRemove(el),
      }),
    )
  return el
}
export function divider({ label = '', vertical = false } = {}) {
  const el = labelNode('div', 'morsDivider', { text: label })
  el.setAttribute('role', 'separator')
  el.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal')
  return el
}
export function spinner({ label = msg('loading'), size: s } = {}) {
  const el = size(element('span', 'morsSpinner'), { label, size: s })
  el.setAttribute('role', 'status')
  return el
}
export function image({ src, alt = '', fit = 'contain', width, height }) {
  const img = element('img', 'morsImage')
  img.alt = alt
  img.loading = 'lazy'
  img.decoding = 'async'
  if (width) img.width = width
  if (height) img.height = height
  img.style.objectFit = fit
  img.src = src
  return img
}
export function banner({ label, content, tone = 'info', onClose }) {
  const box = element('div', 'morsBanner'),
    body = element('div')
  box.dataset.tone = tone
  box.setAttribute('role', tone === 'error' ? 'alert' : 'status')
  if (label) body.append(labelNode('strong', '', { text: label }))
  if (content != null) body.append(content)
  box.append(icon(tone === 'success' ? 'check' : 'info'), body)
  if (onClose)
    box.append(
      button({
        iconOnly: true,
        icon: 'close',
        tone: 'quiet',
        size: 'compact',
        label: msg('close'),
        onClick: () => {
          box.remove()
          onClose()
        },
      }),
    )
  return box
}
export function scrollArea(children = [], { maxHeight = 240, axis = 'y', label } = {}) {
  const el = size(element('div', 'morsScroll'), { label })
  el.tabIndex = 0
  el.style.maxHeight = typeof maxHeight === 'number' ? maxHeight + 'px' : maxHeight
  el.style.overflowX = axis === 'y' ? 'hidden' : 'auto'
  el.style.overflowY = axis === 'x' ? 'hidden' : 'auto'
  el.append(...children)
  return el
}
export function view(children = [], opt = {}) {
  const el = scrollArea(children, opt)
  el.classList.add('morsView')
  if (opt.padded !== false) el.style.padding = '12px'
  return el
}
export function absolute(children = [], { height = 160, label } = {}) {
  const el = size(element('div', 'morsAbsolute'), { label })
  el.style.height = typeof height === 'number' ? height + 'px' : height
  for (const item of children) {
    const slot = element('div')
    for (const key of ['left', 'right', 'top', 'bottom', 'width', 'height']) {
      const n = item[key]
      if (n != null) slot.style[key] = typeof n === 'number' ? n + 'px' : n
    }
    slot.append(item.content)
    el.append(slot)
  }
  return el
}
export function breadcrumbs({ items, label = msg('path'), onChange }) {
  const el = size(element('div', 'morsCrumbs'), { label })
  el.setAttribute('role', 'navigation')
  items.forEach((item, i) => {
    if (i) el.append(icon('chevron'))
    const b = button({
      tone: 'quiet',
      size: 'compact',
      label: item.label,
      icon: item.icon,
      onClick: () => onChange?.(item, i),
    })
    if (i === items.length - 1) b.setAttribute('aria-current', 'page')
    el.append(b)
  })
  return el
}
export function seriesChart({ series, label = msg('trend'), min, max, limit = 180 }) {
  const svg = document.createElementNS(svgNS, 'svg')
  svg.classList.add('morsChart')
  svg.setAttribute('role', 'img')
  svg.setAttribute('viewBox', '0 0 300 112')
  function setValue(next) {
    const lines = next.map((s) => ({ ...s, values: s.values.slice(-limit) }))
    const values = lines.flatMap((s) => s.values)
    const lo = min ?? Math.min(0, ...values),
      hi = max ?? Math.max(1, ...values)
    svg.setAttribute(
      'aria-label',
      label + ' ' + lines.map((s) => s.label + ' ' + (s.values.at(-1) ?? '')).join(', '),
    )
    svg.replaceChildren(
      ...lines.map((s, i) => {
        const p = document.createElementNS(svgNS, 'polyline')
        p.setAttribute(
          'points',
          s.values
            .map((v, j) =>
              [
                4 + (292 * j) / Math.max(1, s.values.length - 1),
                104 - (96 * (v - lo)) / (hi - lo || 1),
              ].join(','),
            )
            .join(' '),
        )
        p.style.stroke = s.color || ['var(--mors-accent)', '#85dfdb', '#ffcba3'][i % 3]
        const title = document.createElementNS(svgNS, 'title')
        title.textContent = s.label
        p.append(title)
        return p
      }),
    )
  }
  setValue(series)
  return Object.assign(svg, { setValue })
}
