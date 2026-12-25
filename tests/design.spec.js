import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'

const open = async (page) => {
  await page.goto('/examples/design.html')
  await page.locator('.morsSpline').waitFor()
  await page.evaluate(async () => {
    window.ui = await import('/src/index.js')
  })
}
const read = (page) => page.locator('.morsSpline').evaluate((c) => c.getValue())
const layout = (page) => page.locator('.morsDock').evaluate((d) => d.getLayout())
const center = async (el) => {
  const { x, y, width, height } = await el.boundingBox()
  return [x + width / 2, y + height / 2]
}
test.beforeEach(async ({ page }) => {
  await open(page)
})
test('split a cubic exactly, edit a step and keep input snapshots independent', async ({ page }) => {
  const data = await page.evaluate(() => {
    const source = [
        { x: -1, y: 0, segment: 'bezier', out: [0, 1] },
        { x: 1, y: 0, in: [0, 1] },
      ],
      events = []
    const c = ui.editor.curveEditor({ value: source, xMin: -1, onEdit: (e) => events.push(e.phase) })
    document.body.append(c)
    c.querySelector('[title="插入点"]').click()
    const path = ui.editor.curvePath(c.getValue())
    const next = c.getValue()
    next[0].out[1] = 5
    let threw = false
    try {
      c.setValue(next)
    } catch {
      threw = true
    }
    const state = c.getValue()
    c.setValue(state)
    c.destroy()
    c.remove()
    return { path, source, events, state, threw }
  })
  expect(data.threw).toBeTruthy()
  expect(data.source[0].out).toEqual([0, 1])
  expect(data.state[1]).toMatchObject({ x: 0, y: 0.75, in: [-0.5, 0], out: [0.5, 0] })
  expect(data.path).toBe('M-1 0 C-1 0.5 -0.5 0.75 0 0.75 C0.5 0.75 1 0.5 1 0')
  expect(data.events).toEqual(['begin', 'update', 'commit'])
  const mode = page.locator('.morsSpline select')
  await mode.selectOption('step')
  await page.getByRole('button', { name: '插入点' }).click()
  const points = await read(page)
  expect(points[2].y).toBe(points[1].y)
  await page.keyboard.press('Delete')
  expect(await read(page)).toHaveLength(3)
  await expect(mode).toBeDisabled()
  await page.locator('[data-part=point]').nth(1).click()
  await mode.selectOption('line')
  expect((await read(page))[1].segment).toBe('line')
  expect((await read(page))[2].segment).toBeUndefined()
})
test('tangent symmetry, drag cancellation, pointer snapping, and keyboard precision', async ({
  page,
}) => {
  await page.getByRole('button', { name: '联动切线' }).click()
  const handle = page.locator('[data-part=out]')
  await handle.focus()
  await page.keyboard.press('Alt+ArrowUp')
  const p = (await read(page))[1]
  expect(p.out[1]).toBeCloseTo(-0.044)
  expect(p.in[0]).toBeCloseTo(-p.out[0])
  expect(p.in[1]).toBeCloseTo(-p.out[1])
  const point = page.locator('[data-part=point]').nth(1)
  const before = await read(page)
  // Keyboard focus can scroll a dock. Resolve a stable pointer target before using relative offsets.
  await point.hover()
  const [x, y] = await center(point)
  await page.mouse.down()
  await expect(point).toBeFocused()
  await page.mouse.move(x - 42, y - 52, { steps: 5 })
  await expect.poll(() => read(page)).not.toEqual(before)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await read(page)).toEqual(before)
  await point.hover()
  await page.mouse.down()
  await page.mouse.move(x - 40, y - 30, { steps: 5 })
  await page.mouse.up()
  const moved = (await read(page))[1]
  expect(moved).not.toEqual(before[1])
  expect(moved.x).toBeCloseTo(Math.round(moved.x * 20) / 20)
  expect(moved.y).toBeCloseTo(Math.round(moved.y * 20) / 20)
  await point.press('Alt+ArrowLeft')
  expect((await read(page))[1].x).toBeCloseTo(moved.x - 0.01)
  await page.locator('.morsSplineFooter input').first().press('ArrowUp')
  expect((await read(page))[1].x).toBeCloseTo(moved.x)
})
test('nested splits, cross-pane moves, persisted windows and rollback of invalid layouts', async ({
  page,
}) => {
  const result = await page.locator('.morsDock').evaluate((d) => {
    const curve = document.querySelector('.morsSpline')
    const original = d.getLayout()
    d.move('guide', 'view', 'bottom')
    const a = d.getLayout()
    d.move('curve', 'guide')
    const b = d.getLayout()
    d.floatPane('curve', { x: 5, y: 9, width: 331, height: 314 })
    const saved = d.getLayout()
    d.move('curve', 'view', 'left')
    d.setLayout(JSON.parse(JSON.stringify(saved)))
    const invalid = structuredClone(saved)
    invalid.floating[0].id = 'view'
    let failed = false
    try {
      d.setLayout(invalid)
    } catch {
      failed = true
    }
    const restored = d.getLayout()
    const retained = d.querySelector('.morsSpline') === curve
    d.setLayout({
      groups: [
        ['curve', 'presets'],
        ['view', 'guide'],
      ],
      active: ['curve', 'guide'],
      ratio: 32,
    })
    const pair = d.getLayout()
    d.setLayout(original)
    return { a, b, saved, restored, retained, failed, pair }
  })
  expect(result.a.root.first.second.active).toBe('guide')
  expect(result.b.root.first.second.tabs).toEqual(['guide', 'curve'])
  expect(result.restored).toEqual(result.saved)
  expect(result.retained && result.failed).toBeTruthy()
  expect(result.pair.root.first.active).toBe('curve')
})
test('float and dock with keyboard, resize and preserve state on locale change', async ({ page }) => {
  await page.locator('.morsPane > button').nth(1).press('Enter')
  await page.getByRole('menuitem', { name: '浮动' }).press('Enter')
  const header = page.locator('.morsDockTitle button').first()
  await expect(header).toBeFocused()
  const win = page.locator('.morsDockWindow')
  const start = await win.boundingBox()
  await header.press('ArrowRight')
  await win.locator(':scope > button').press('Shift+ArrowRight')
  const end = await win.boundingBox()
  expect(end.x - start.x).toBeCloseTo(8)
  expect(end.width - start.width).toBeCloseTo(32)
  await page.locator('[data-part=point]').nth(1).press('Insert')
  const before = await read(page),
    state = await layout(page)
  await page.getByLabel('语言').selectOption('en')
  expect(await read(page)).toEqual(before)
  expect(await layout(page)).toEqual(state)
  await expect(page.getByRole('button', { name: 'Insert point' })).toBeVisible()
  await expect(page.locator('.morsSpline [data-part=point]').nth(2)).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Dock', exact: true }).press('Enter')
  await page.getByRole('menuitem', { name: 'Move to Elevation' }).press('Enter')
  await expect(win).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Roof profile' })).toBeFocused()
})
test('pointer drag splits at the edge, title can dock over a tab strip', async ({ page }) => {
  const view = page.locator('.morsPane').first()
  const r = await view.boundingBox()
  await page
    .getByRole('tab', { name: '操作说明' })
    .dragTo(view, { targetPosition: { x: Math.round(r.width * 0.45), y: Math.round(r.height - 25) } })
  await expect.poll(async () => (await layout(page)).root.first.second?.active).toBe('guide')
  await page.locator('.morsDock').evaluate((d) => d.floatPane('guide', { x: 110, y: 200 }))
  const header = page.locator('.morsDockTitle button').first()
  const [x, y] = await center(header)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 30, y + 50, { steps: 5 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect((await layout(page)).floating[0].x).toBe(110)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(r.x + 120, r.y + 20, { steps: 10 })
  await page.mouse.up()
  expect((await layout(page)).root.first.tabs).toEqual(['view', 'guide'])
})
test('scoped palette reaches overlays, message overrides apply across entry points', async ({
  page,
}) => {
  const result = await page.evaluate(() => {
    const host = document.querySelector('main')
    const b = host.querySelector('.morsPane > button')
    const accent = (node) => getComputedStyle(node).getPropertyValue('--mors-accent').trim()
    ui.setTheme(host, 'jade', { '--mors-accent': '#ff1234' })
    b.click()
    const popup = document.querySelector('.morsFloat')
    const a = accent(popup)
    ui.setTheme(host, 'contrast')
    const colors = [a, accent(popup), accent(document.documentElement)]
    popup.close()
    ui.setLocale('en-US', { point: 'Anchor' })
    const curve = ui.editor.curveEditor()
    const result = [
      ui.getLocale(),
      curve.querySelector('[data-part=point]').getAttribute('aria-label'),
      ui.spinner().getAttribute('aria-label'),
      ui.game.joystick().getAttribute('aria-label'),
    ]
    curve.destroy()
    return { colors, result }
  })
  expect(result.colors).toEqual(['#ff1234', '#ffe45b', '#b5a7ff'])
  expect(result.result).toEqual(['en-US', 'Anchor 1 · 0, 0', 'Loading', 'Joystick'])
})
test('workspace accessibility across palettes, navigation and compact layout', async ({ page }) => {
  await page.addScriptTag({ path: resolve('node_modules/axe-core/axe.min.js') })
  for (const theme of ['violet', 'jade', 'contrast']) {
    await page.locator('nav select').first().selectOption(theme)
    if (theme === 'jade') {
      await page.getByRole('tab', { name: '轮廓预设' }).press('ArrowRight')
      await expect(page.getByRole('tab', { name: '操作说明' })).toHaveAttribute('aria-selected', 'true')
      await page.setViewportSize({ width: 375, height: 780 })
      await page.getByLabel('语言').selectOption('en')
    }
    if (theme === 'contrast') await page.locator('.morsDock').evaluate((d) => d.floatPane('curve'))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    const issues = await page.evaluate(async () =>
      (await axe.run()).violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
    )
    expect(issues).toEqual([])
  }
})
test('curve in the inspector commits one mutation, cancels a live drag and permits silent document updates', async ({
  page,
}) => {
  await page.evaluate(() => {
    const mutations = []
    const form = ui.editor.propertyForm({
      targets: [
        {
          profile: [
            { x: 0.2, y: 0.1 },
            { x: 0.7, y: 0.8 },
          ],
        },
      ],
      groups: [
        { label: 'Geometry', fields: [{ key: 'profile', label: 'Profile', kind: 'curveEditor' }] },
      ],
      onMutation: (e) => mutations.push(e),
    })
    document.body.replaceChildren(form)
    window.inspect = () => [form.getTargets()[0], mutations.length]
    window.form = form
  })
  const point = page.locator('[data-part=point]').first()
  await point.press('ArrowRight')
  const committed = await page.evaluate(() => inspect())
  expect(committed[0].profile[0].x).toBeCloseTo(0.21)
  expect(committed[1]).toBe(1)
  const [x, y] = await center(point)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 36, y - 27, { steps: 4 })
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => inspect())).toEqual(committed)
  await page.evaluate(() =>
    form.setValue({
      profile: [
        { x: 0, y: 0.3 },
        { x: 0.51, y: 0.61 },
      ],
    }),
  )
  expect((await read(page))[1].y).toBeCloseTo(0.61)
  expect((await page.evaluate(() => inspect()))[1]).toBe(1)
})
test('settings and keyboard-accessible inspector controls pass automated checks', async ({ page }) => {
  for (const path of ['settings', 'architecture']) {
    await page.goto('/examples/' + path + '.html')
    await page.addScriptTag({ path: resolve('node_modules/axe-core/axe.min.js') })
    if (path === 'architecture') {
      await expect(page.getByRole('treeitem', { name: '一进院落', exact: true })).toHaveAttribute(
        'aria-expanded',
        'true',
      )
      await page.getByRole('button', { name: '瓦色' }).click()
    }
    const violations = await page.evaluate(async () =>
      (await axe.run()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    )
    expect(violations).toEqual([])
  }
})

test('returning from a constrained curve preview restores the original handles', async ({ page }) => {
  const point = page.locator('[data-part=point]').nth(1)
  const before = await read(page)
  const [x, y] = await center(point)
  const plot = await page.locator('.morsSplinePlot').boundingBox()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(plot.x - 10, y, { steps: 6 })
  await expect.poll(async () => (await read(page))[1].x).toBe(0)
  await page.mouse.move(x, y, { steps: 6 })
  await page.mouse.up()
  const after = await read(page)
  expect(after[1].in).toEqual(before[1].in)
  expect(after[1].out).toEqual(before[1].out)
})
