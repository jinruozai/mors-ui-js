// A theme is a local CSS scope. Only release inline tokens owned by this call.
const applied = new WeakMap()
const themes = ['violet', 'jade', 'contrast']
export function setTheme(root, theme, overrides = {}) {
  if (!themes.includes(theme)) throw new RangeError('Unknown theme')
  const entries = Object.entries(overrides)
  for (const [name, value] of entries) {
    if (!/^--mors-[a-z0-9-]+$/.test(name) || typeof value !== 'string')
      throw new TypeError('Invalid Mors token')
  }
  for (const [key, value, priority] of applied.get(root) ?? [])
    root.style.setProperty(key, value, priority)
  applied.set(
    root,
    entries.map(([key]) => [key, root.style.getPropertyValue(key), root.style.getPropertyPriority(key)]),
  )
  root.dataset.morsTheme = theme
  for (const [key, value] of entries) root.style.setProperty(key, value)
}
