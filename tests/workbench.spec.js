import { test, expect } from '@playwright/test'

async function drag(page, locator, dx, dy = 0, escape = false) {
  const r = await locator.boundingBox()
  const x = r.x + r.width / 2,
    y = r.y + r.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  if (escape) await page.keyboard.press('Escape')
  await page.mouse.up()
}

test('fixed workspace sizes, cancellation, focus and scene state survive tab changes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1350, height: 850 })
  await page.goto('/examples/studio.html#editor')
  const layout = page.locator('#editor .morsWorkbench')
  const left = layout.getByRole('separator', { name: '左侧栏宽度' })
  const bottom = layout.getByRole('separator', { name: '底部面板高度' })
  const main = page.locator('#mainArea')
  const before = await main.boundingBox()
  await drag(page, left, 56)
  await expect(left).toHaveAttribute('aria-valuenow', '304')
  await drag(page, left, -24, 0, true)
  await expect(left).toHaveAttribute('aria-valuenow', '304')
  await left.press('Shift+ArrowLeft')
  await expect(left).toHaveAttribute('aria-valuenow', '294')
  expect((await main.boundingBox()).width).toBe(before.width - 46)
  await bottom.press('Shift+ArrowUp')
  await expect(bottom).toHaveAttribute('aria-valuenow', '218')
  await page.locator('#sceneTree [data-id=Moon] .morsTreeLabel').click()
  await page.locator('#focusView button').click()
  await expect(page.locator('#rightArea')).toBeHidden()
  expect((await main.boundingBox()).width).toBeGreaterThan(before.width)
  await page.keyboard.press('Escape')
  await expect(left).toHaveAttribute('aria-valuenow', '294')
  await page.locator('#toTime').click()
  await expect(page.locator('#mTarget')).toHaveValue('moon')
  await expect(page.locator('#mActor use')).toHaveAttribute('href', '#moon')
  await page.locator('#toTree').click()
  await expect(page.locator('#treePane')).toBeVisible()
  await page.locator('#bottomBar').getByText('输出').click()
  await expect(bottom).toHaveAttribute('aria-valuenow', '218')
  await expect(page.locator('#sprite use')).toHaveAttribute('href', '#moon')
  await left.dblclick()
  await expect(left).toHaveAttribute('aria-valuenow', '248')
})

test('viewport motion leaves the document alone and scaled edits form single history steps', async ({
  page,
}) => {
  await page.goto('/examples/studio.html#editor')
  const world = page.locator('#world')
  const x = page.locator('#properties [data-prop=x]')
  await page.getByRole('button', { name: '放大场景' }).click()
  expect(await world.evaluate((v) => v.getViewport().zoom)).toBeCloseTo(1.2)
  await drag(page, page.locator('#sprite'), 36)
  await expect(x).toHaveValue('30')
  await drag(page, page.locator('#sprite'), 24, 0, true)
  await expect(x).toHaveValue('30')
  await page.locator('#bottomBar').getByText('历史').click()
  await expect(page.locator('#historyPane button')).toHaveCount(2)
  await page.locator('#historyPane').getByText('初始状态').click()
  await expect(x).toHaveValue('0')
  await page.locator('#redo').click()
  await expect(x).toHaveValue('30')
  await page.locator('#cameraTools button').nth(1).click()
  expect(await world.evaluate((v) => v.getViewport())).toEqual({ x: 0, y: 0, zoom: 1 })
  await page.locator('#toTime').click()
  await page.locator('#mPlay').click()
  await expect.poll(async () => Number(await page.locator('#mClock').inputValue())).toBeGreaterThan(0)
  await page.locator('#stopMotion').click()
  await expect(page.locator('#mClock')).toHaveValue('0.00')
  await page.locator('#bottomBar').getByText('性能').click()
  await expect(page.locator('#performancePane')).toContainText('FPS')
})

test('narrow workbench overlays sidebars without pushing the viewport off screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/examples/studio.html#editor')
  const header = page.locator('#editorTop')
  await expect(header.locator('#runBar button:visible')).toHaveCount(7)
  expect(await header.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
  const side = page.locator('#editor .explorer'),
    right = page.locator('#rightArea')
  await expect(side).toBeHidden()
  await expect(right).toBeHidden()
  const before = await page.locator('#mainArea').boundingBox()
  await page.getByRole('button', { name: '左侧栏', exact: true }).click()
  await expect(side).toBeVisible()
  await page.getByRole('button', { name: '右侧栏', exact: true }).click()
  await expect(side).toBeHidden()
  await expect(right).toBeVisible()
  expect(await page.locator('#mainArea').boundingBox()).toEqual(before)
  await page.locator('#propertyQuery').press('Escape')
  await expect(right).toBeHidden()
  await page.locator('#toTree').click()
  await expect(page.locator('#board')).toBeVisible()
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([375, 812])
  await page.setViewportSize({ width: 1200, height: 830 })
  await expect(side).toBeVisible()
  await expect(right).toBeVisible()
})

test('project controls stay centered and operate independently of the timeline panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 840 })
  await page.goto('/examples/studio.html#editor')
  const header = page.locator('#editorTop')
  const bar = header.locator('#runBar')
  const pause = bar.locator('#pauseRun')
  const stop = bar.locator('#stopRun')
  const run = bar.locator('#runProject')
  const clock = page.locator('#mClock')
  await expect(bar.locator('button')).toHaveCount(7)
  expect(await bar.locator('button').evaluateAll((btns) => btns.map((b) => b.id))).toEqual([
    'runProject',
    'runScene',
    'pauseRun',
    'stopRun',
    'runInput',
    'runCamera',
    'runTarget',
  ])
  const box = await bar.boundingBox()
  expect((await header.boundingBox()).height).toBe(36)
  expect(box.x + box.width / 2).toBeCloseTo(640, 0)
  await expect(pause).toBeDisabled()
  await expect(stop).toBeDisabled()
  await run.click()
  await expect(run).toHaveAccessibleName('重新运行')
  await expect(bar.locator('#runScene')).toBeDisabled()
  await expect(page.locator('#motion')).toBeHidden()
  await expect(page.locator('#mActor')).toBeVisible()
  await expect.poll(async () => Number(await clock.inputValue())).toBeGreaterThan(0)
  await pause.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'true')
  const frozen = await clock.inputValue()
  await page.waitForTimeout(160)
  await expect(clock).toHaveValue(frozen)
  await run.click()
  await expect(pause).toHaveAttribute('aria-pressed', 'false')
  await bar.locator('#runInput').click()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#mActor')).toHaveCSS('translate', '8px')
  await bar.locator('#runCamera').click()
  await expect(page.locator('#sceneCamera')).toHaveCSS('transform', 'none')
  await expect(page.locator('#sceneCamera .graph')).toBeHidden()
  await stop.click()
  await expect(page.locator('#sprite')).toBeVisible()
  await expect(page.locator('#motionScene')).toBeHidden()
  await expect(stop).toBeDisabled()
})

test('the language selector and separate scene preview are wired to the project bar', async ({
  page,
}) => {
  await page.goto('/examples/studio.html#editor')
  const language = page.locator('#editorLanguage select')
  await language.selectOption('en')
  await expect(page.locator('#runProject')).toHaveAccessibleName('Run Project')
  await page.locator('#projectMenu button').click()
  await expect(page.getByRole('menuitem', { name: 'Component Library' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.locator('#runTarget').click()
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.locator('#runScene').click()])
  await expect(popup.locator('#mActor')).toBeVisible()
  await expect(page.locator('#runTarget')).toBeDisabled()
  await page.locator('#pauseRun').click()
  await expect(page.locator('#pauseRun')).toHaveAccessibleName('Resume')
  await popup.close()
  await expect(page.locator('#stopRun')).toBeDisabled()
  await language.selectOption('zh-CN')
  await expect(page.locator('#runProject')).toHaveAccessibleName('运行项目')
  await expect(page.locator('#toTime')).toContainText('动画')
})
