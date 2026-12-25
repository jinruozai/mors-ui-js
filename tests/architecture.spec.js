import { test, expect } from '@playwright/test'

test('public standard fields round trip silently and commit a discrete edit once', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const ui = await import('/src/standard/index.js')
    document.body.replaceChildren()
    const events = []
    const opt = {
      label: 'Choice',
      options: ['a', 'b'],
      onChange: (v) => events.push(v),
      onCommit: (v) => events.push(v),
    }
    const fields = [
      [ui.input(opt), 'draft'],
      [ui.textarea(opt), 'tea'],
      [ui.input({ ...opt, type: 'number' }), 3],
      [ui.select(opt), 'b'],
      [ui.tagInput(opt), ['roof', 'wall']],
      [ui.toggle(opt), true],
      [ui.check(opt), true],
      [ui.segment(opt), 'b'],
      [ui.radioGroup(opt), 'b'],
    ]
    const values = fields.map(([el, v]) => {
      document.body.append(el)
      el.setValue(v)
      return el.getValue()
    })
    fields.at(-1)[0].querySelector('input').click()
    fields.at(-2)[0].querySelector('button').click()
    fields.at(-3)[0].querySelector('input').click()
    return { events, values }
  })
  expect(result.values).toEqual(['draft', 'tea', 3, 'b', ['roof', 'wall'], true, true, 'b', 'b'])
  expect(result.events).toEqual(['a', 'a', 'a', 'a', false, false])
})

test('scoped palettes inherit live host tokens and clean up with their owner', async ({ page }) => {
  await page.goto('/')
  const tokens = await page.evaluate(async () => {
    const ui = await import('/src/standard/index.js')
    const root = document.createElement('section')
    root.setAttribute('data-mors-root', '')
    document.body.replaceChildren(root)
    const trigger = ui.button({ label: 'Open' })
    root.append(trigger)
    const box = ui.popover({ anchor: trigger, content: 'Menu' })
    root.style.setProperty('--mors-ink', '#ffcbce')
    return getComputedStyle(box).getPropertyValue('--mors-ink')
  })
  expect(tokens).toBe('#ffcbce')
  await page.evaluate(() => document.querySelector('[data-mors-root]').remove())
  await expect(page.locator('.morsFloat')).toHaveCount(0)
})

test('architectural example binds tree, elevation, edits, history and selection loss', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/examples/architecture.html')
  const west = page.getByRole('button', { name: '选中 西厢' })
  await west.click({ modifiers: ['ControlOrMeta'] })
  await expect(page.locator('output')).toContainText('已选 2')
  await expect(page.locator('[role=treeitem][aria-selected=true]')).toHaveCount(2)
  const x = page.getByLabel('面阔 / 柱高 X')
  await x.fill('6')
  await expect(west).toContainText('6 × 3.1')
  await x.press('Escape')
  await expect(west).toContainText('5.2 × 3.1')
  await expect(page.getByText('撤销')).toBeDisabled()
  await x.fill('7')
  await x.press('Enter')
  await expect(page.getByRole('button', { name: '选中 春和堂' })).toContainText('7 × 4.25')
  await page.getByText('撤销').click()
  await expect(west).toContainText('5.2 × 3.1')
  await page.keyboard.press('Control+Shift+z')
  await expect(west).toContainText('7 × 3.1')
  await page.keyboard.press('Escape')
  await expect(page.getByText('在画布或层级中选择建筑')).toBeVisible()
  await page.getByRole('treeitem', { name: '东厢' }).click()
  await expect(x).toHaveValue('5.2')
  expect(errors).toEqual([])
})

test('compact inspector restores its opener after the color editor closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/examples/architecture.html')
  const button = page.getByRole('button', { name: '属性栏' })
  await button.click()
  await page.getByRole('button', { name: '瓦色' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: '瓦色' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
