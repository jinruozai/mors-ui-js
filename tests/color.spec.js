import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/#colorInput')
  await page.evaluate(async () => {
    window.ui = await import('/src/index.js')
    window.log = []
    window.mount = (options) => {
      window.picker = ui.colorInput({
        label: '颜色',
        value: '#b5a7ffcc',
        alpha: true,
        onChange: (v) => log.push(['change', v]),
        onCommit: (v) => log.push(['commit', v]),
        onCancel: () => log.push(['cancel']),
        onFavoritesChange: (v) => log.push(['saved', v]),
        ...options,
      })
      document.body.replaceChildren(picker)
    }
    mount()
  })
})

test('one color, three editing modes, favorites and typed values', async ({ page }) => {
  const field = page.getByLabel('颜色 HEX')
  await expect(field).toHaveValue('#B5A7FFCC')
  await page.locator('.morsColor button').click()
  const panel = page.locator('.morsPaletteFloat')
  await panel.getByText('RGB', { exact: true }).click()
  const nums = panel.locator('input[type=number]')
  expect(await nums.evaluateAll((nodes) => nodes.map((n) => n.value))).toEqual([
    '181',
    '167',
    '255',
    '0.8',
  ])
  await panel.getByText('HSL', { exact: true }).click()
  expect(await nums.evaluateAll((nodes) => nodes.map((n) => n.value))).toEqual([
    '250',
    '100',
    '83',
    '0.8',
  ])
  expect(await page.evaluate(() => log)).toEqual([])
  await panel.getByText('RGB', { exact: true }).click()
  await nums.first().fill('40')
  await nums.first().press('Enter')
  await expect(field).toHaveValue('#28A7FFCC')
  expect(await page.evaluate(() => log.filter((e) => e[0] === 'commit'))).toEqual([
    ['commit', '#28a7ffcc'],
  ])
  await panel.getByText('HEX', { exact: true }).click()
  await panel.getByLabel('收藏颜色').click()
  const text = panel.locator('.morsHex')
  await text.fill('ff0000')
  await text.press('Enter')
  await expect(field).toHaveValue('#FF0000CC')
  await panel.getByLabel('#28a7ffcc').click()
  await expect(field).toHaveValue('#28A7FFCC')
  await panel.getByLabel('#28a7ffcc').press('Delete')
  expect(await page.evaluate(() => log.filter((e) => e[0] === 'saved'))).toEqual([
    ['saved', ['#28a7ffcc']],
    ['saved', []],
  ])
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(page.locator('.morsPaint')).toBeFocused()
  await field.fill('invalid')
  await field.press('Enter')
  await expect(field).toHaveValue('#28A7FFCC')
})

for (const motion of ['reduce', 'no-preference'])
  test(
    motion + ' spectrum, range and numeric edits have explicit commit and cancellation boundaries',
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion })
      await page.locator('.morsColor button').click()
      const panel = page.locator('.morsPaletteFloat')
      const sv = panel.locator('.morsSpectrum')
      // Wait for hit testing on the mounted panel, then distinguish press from drag.
      await sv.hover({ position: { x: 10, y: 20 } })
      const r = await sv.boundingBox()
      const hex = page.getByLabel('颜色 HEX')
      await page.mouse.down()
      await expect(hex).not.toHaveValue('#B5A7FFCC')
      const pressed = await hex.inputValue()
      await page.mouse.move(r.x + r.width * 0.7, r.y + r.height * 0.75, { steps: 3 })
      await expect(hex).not.toHaveValue(pressed)
      await page.keyboard.press('Escape')
      await page.mouse.up()
      await expect(page.getByLabel('颜色 HEX')).toHaveValue('#B5A7FFCC')
      await expect(panel).toBeVisible()
      await panel.getByText('RGB', { exact: true }).click()
      const red = panel.locator('input[type=number]').first()
      await red.fill('128')
      await red.press('Escape')
      await expect(page.getByLabel('颜色 HEX')).toHaveValue('#B5A7FFCC')
      expect(await page.evaluate(() => log.filter((e) => e[0] === 'commit'))).toEqual([])
      await page.getByLabel('透明度', { exact: true }).press('Home')
      await expect(page.getByLabel('颜色 HEX')).toHaveValue('#B5A7FF00')
      await sv.click({ position: { x: 30, y: 50 } })
      expect(await page.evaluate(() => log.filter((e) => e[0] === 'commit').length)).toBe(2)
      await page.evaluate(() => picker.destroy())
      await expect(panel).toHaveCount(0)
    },
  )

test('RGBA, ARGB and normalized vectors round trip silently, hue survives grey', async ({ page }) => {
  expect(
    await page.evaluate(() => {
      const argb = ui.colorInput({ valueKind: 'argb', alpha: true, value: 0x801abbcc })
      const vector = ui.colorInput({
        valueKind: 'vector',
        alpha: true,
        valueScale: 1,
        value: [0, 1, 0, 0.5],
      })
      return [argb.getValue(), vector.getValue()]
    }),
  ).toEqual([0x801abbcc, [0, 1, 0, 128 / 255]])
  await page.evaluate(() => mount({ value: '#808080', alpha: false, inline: true }))
  const hue = page.getByLabel('色相')
  await hue.focus()
  await hue.press('Home')
  await hue.press('ArrowRight')
  const sv = page.locator('.morsSpectrum')
  await sv.press('ArrowRight')
  await expect(hue).toHaveValue('1')
  await expect(page.locator('.morsAlphaTrack')).toHaveCount(0)
  await page.evaluate(() => picker.setValue('#00ff00'))
  await expect(hue).toHaveValue('120')
  await expect(page.locator('.morsHex')).toHaveValue('#00FF00')
})

test('gradient and inspector share the picker and close cleanly in narrow hosts', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 490 })
  await page.evaluate(() => {
    window.gradient = ui.editor.gradientInput({ alpha: true })
    document.body.replaceChildren(gradient)
  })
  await page.getByLabel('色标颜色', { exact: true }).click()
  const panel = page.locator('.morsPaletteFloat')
  const rect = await panel.boundingBox()
  expect(rect.x).toBeGreaterThanOrEqual(7)
  expect(rect.x + rect.width).toBeLessThanOrEqual(313)
  await panel.locator('.morsHex').fill('#12345678')
  await panel.locator('.morsHex').press('Enter')
  expect(await page.evaluate(() => gradient.getValue().stops[1].color)).toBe('#12345678')
  await page.evaluate(() => gradient.destroy())
  await expect(panel).toHaveCount(0)
  await page.evaluate(() => {
    window.form = ui.editor.inspector({
      groups: [{ label: '颜色', fields: [{ kind: 'color', key: 'ink', label: '墨色' }] }],
      value: { ink: '#123456' },
    })
    document.body.replaceChildren(form)
  })
  await page.getByLabel('墨色', { exact: true }).click()
  await panel.locator('.morsHex').fill('#fedcba')
  await panel.locator('.morsHex').press('Enter')
  expect(await page.evaluate(() => form.getTargets()[0].ink)).toBe('#fedcba')
  await page.evaluate(() => form.destroy())
  await expect(panel).toHaveCount(0)
})
