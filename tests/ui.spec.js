import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import * as library from 'mors-ui-js'
import { catalog } from '../docs/catalog.js'

test('catalog and all 59 migration entries resolve to public factories', async () => {
  const entries = new Map(catalog.map((item) => [item.id, item.area]))
  expect(entries.size).toBe(catalog.length)
  for (const [name, area] of entries) expect(typeof library[area][name], name).toBe('function')
  const source = readFileSync(new URL('../docs/coverage.md', import.meta.url), 'utf8')
  const mappings = Array.from(
    source.matchAll(/\[\x60(standard|editor)\.(\w+)\x60\]\(http:\/\/127\.0\.0\.1:4173\/#(\w+)\)/g),
  )
  expect(mappings).toHaveLength(59)
  for (const [, area, name, id] of mappings) {
    expect(id).toBe(name)
    expect(entries.get(name), name).toBe(area)
  }
})

const open = async (page, path = '/') => {
  await page.goto(path)
  await page.waitForLoadState('load')
}
async function drag(page, locator, delta, cancel = false) {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + delta, y, { steps: 6 })
  await page.evaluate(() => new Promise(requestAnimationFrame))
  if (cancel) await page.keyboard.press('Escape')
  await page.mouse.up()
}
test('tree keyboard, search and focus are independent from selection', async ({ page }) => {
  await open(page)
  const tree = page.getByRole('tree')
  const row = (id) => tree.locator('[data-id="' + id + '"]')
  await expect(row('Crystal')).toHaveAttribute('aria-selected', 'true')
  await row('Crystal').focus()
  await page.keyboard.press('ArrowDown')
  await expect(row('Moon')).toBeFocused()
  await expect(row('Crystal')).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Enter')
  await expect(row('Moon')).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('ArrowLeft')
  await expect(row('objects')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(row('Moon')).toBeHidden()
  const search = page.locator('#preview input[type=search]')
  await search.fill('Moon')
  await expect(row('Moon')).toBeVisible()
  await expect(row('Planet')).toBeHidden()
  await search.fill('')
  await expect(row('Moon')).toBeHidden()
  await expect(page.locator('.subject')).toHaveCSS('opacity', '1')
})
test('closed branches stay lazy, slots accept plain text, replacing data is silent', async ({
  page,
}) => {
  await open(page)
  const result = await page.evaluate(async () => {
    const { tree } = await import('/src/standard/index.js')
    let calls = 0
    const rows = Array.from({ length: 2000 }, (_, i) => ({ id: String(i), label: 'Row ' + i }))
    const t = tree({ items: [{ id: 'a', label: 'A', children: rows }], onChange: () => calls++ })
    const initial = t.querySelectorAll('[role=treeitem]').length
    t.setFilter('Row 1937')
    t.setValue('1937')
    const filtered = t.querySelectorAll('[role=treeitem]').length
    t.setItems([{ id: '1937', label: '<b>1937</b>' }])
    t.setFilter('')
    return [
      initial,
      filtered,
      calls,
      t.getValue(),
      t.querySelector('.morsTreeLabel').textContent,
      !!t.querySelector('b'),
    ]
  })
  expect(result).toEqual([1, 2, 0, '1937', '<b>1937</b>', false])
})
test('scene and file adapters share selection, visibility, filter and undo', async ({ page }) => {
  await open(page, '/examples/studio.html#editor')
  const tree = page.locator('#sceneTree')
  await tree.locator('[data-id=Moon] .morsTreeLabel').click()
  await expect(page.locator('#fileTree [data-id=Moon]')).toHaveAttribute('aria-selected', 'true')
  await tree.locator('[data-id=Moon] .morsEye').click()
  await expect(page.locator('#sprite')).toBeHidden()
  await page.locator('#undo').click()
  await expect(page.locator('#sprite')).toBeVisible()
  await page.locator('#fileQuery').fill('Planet')
  await page.locator('#fileTree [data-id=Planet] .morsTreeLabel').click()
  await expect(tree.locator('[data-id=Planet]')).toHaveAttribute('aria-selected', 'true')
  await page.locator('#assetPath').click()
  await expect(page.locator('#fileQuery')).toHaveValue('')
})
test('numeric edits across preview and inspector form one history entry', async ({ page }) => {
  await open(page, '/examples/studio.html#editor')
  const x = page.locator('#properties [data-prop=x]'),
    hud = page.locator('#coords [data-prop=x]')
  await expect(x).toHaveCSS('cursor', 'ew-resize')
  await drag(page, x, 18)
  await expect(hud).toHaveValue('18')
  await drag(page, hud, 20, true)
  await expect(x).toHaveValue('18')
  await page.locator('#undo').click()
  await expect(x).toHaveValue('0')
  await expect(page.locator('#undo')).toBeDisabled()
  await x.click()
  await page.keyboard.type('-4.25')
  await page.keyboard.press('Enter')
  await expect(hud).toHaveValue('-4.25')
})
test('game controls and editor gestures', async ({ page }) => {
  await open(page, '/#lensTabs')
  const lens = page.locator('.morsLens')
  await lens.getByRole('button').first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(lens.getByRole('button').nth(1)).toHaveAttribute('aria-pressed', 'true')
  await open(page, '/#timeline')
  const k = page.locator('.morsTrack button').nth(1)
  const before = await k.getAttribute('aria-label')
  await drag(page, k, 36, true)
  await expect(k).toHaveAttribute('aria-label', before)
  await drag(page, k, 36)
  await expect(k).not.toHaveAttribute('aria-label', before)
  await open(page, '/examples/studio.html#animation')
  await drag(page, page.locator('#mLength'), 20)
  await expect(page.locator('#mDuration')).toHaveValue('3.20')
  await page.locator('#mUndo').click()
  await expect(page.locator('#mDuration')).toHaveValue('3.00')
})
test('all component pages mount, examples parse, and small screens fit', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await open(page)
  const hashes = new Set()
  for (const area of ['standard', 'game', 'editor']) {
    await page.locator('nav [data-area=' + area + ']').click()
    await expect(page.locator('nav [aria-current=page]')).toHaveAttribute('data-area', area)
    for (const id of await page.locator('#catalog a').evaluateAll((nodes) => nodes.map((n) => n.hash)))
      hashes.add(id)
  }
  expect(hashes.size).toBe(92)
  const code = []
  await page.setViewportSize({ width: 375, height: 810 })
  for (const hash of hashes) {
    await page.evaluate((h) => (location.hash = h), hash)
    await expect(page.locator('#name')).toHaveText(hash.slice(1))
    expect(await page.locator('#preview > *').count(), hash).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), hash).toBeLessThanOrEqual(
      375,
    )
    code.push('{\n' + (await page.locator('#source').textContent()).replace(/^import .+$/gm, '') + '\n}')
  }
  execFileSync(process.execPath, ['--check', '--input-type=module'], { input: code.join('\n') })
  await page.evaluate(async (snippets) => {
    const { standard, game, editor } = await import('/src/index.js')
    const target = document.createElement('section')
    document.body.append(target)
    for (const snippet of snippets) {
      const run = new Function(
        'ui',
        'game',
        'editor',
        'target',
        snippet.replace('document.body.append', 'target.append'),
      )
      run(standard, game, editor, target)
      if (!target.firstElementChild) throw Error('Example did not mount: ' + snippet)
      target.firstElementChild.destroy?.()
      target.replaceChildren()
    }
    target.remove()
  }, code)
  expect(errors).toEqual([])
})
test('standalone settings support draft and cancel', async ({ page }) => {
  await open(page, '/examples/settings.html')
  const volume = page.locator('.morsRange').first()
  await drag(page, page.locator('.morsSlider .morsNumber input').first(), 13)
  await expect(volume).toHaveValue('71')
  await page.getByText('取消', { exact: true }).click()
  await expect(volume).toHaveValue('58')
})

test('standalone composition synchronizes scene selection, settings, meter and reset', async ({
  page,
}) => {
  await open(page, '/examples/composition.html')
  await page.locator('#objects [data-id=moon] .morsTreeLabel').click()
  await expect(page.locator('#properties h2')).toHaveText('Moon')
  await page.locator('#objects').getByText('文件树').click()
  await expect(page.locator('#objects [data-id=moon]')).toHaveAttribute('aria-selected', 'true')
  await page.locator('.morsAbility').click()
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '80')
  await expect(page.locator('[data-key=power] input[type=number]')).toHaveValue('80')
  await page.getByText('重置属性').click()
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '70')
})
test('studio snippets resolve to the documented package entry', async ({ page }) => {
  await open(page, '/examples/studio.html')
  await page.locator('#openLab').click()
  for (const [name, entry] of [
    ['向量', 'standard'],
    ['曲线', 'editor'],
    ['滑动', 'game'],
  ]) {
    await page.locator('#labTypes').getByText(name, { exact: true }).click()
    await expect(page.locator('#labCode')).toContainText('mors-ui-js/' + entry)
  }
})

test('studio separates documented components, variants and full examples', async ({ page }) => {
  await open(page, '/examples/studio.html')
  const cards = page.locator('[data-component]:visible')
  for (const [area, count] of [
    ['all', 92],
    ['standard', 57],
    ['game', 5],
    ['editor', 30],
  ]) {
    await page.locator('.areas [data-area=' + area + ']').click()
    await expect(cards).toHaveCount(count)
    if (area !== 'all')
      await expect(page.locator('.cell:visible:not([data-area=' + area + '])')).toHaveCount(0)
    await expect(page.locator('#editor')).toBeHidden()
    await expect(page.locator('#motion')).toBeHidden()
  }
  await page.locator('#findKit').fill('树')
  await expect(cards.locator('h2')).toHaveText(['场景树', '文件树', '状态图', '动画混合树', '行为树'])
  await expect(cards.first().locator('.caption a')).toHaveAttribute('href', '../#sceneTree')
  await page.locator('#findKit').fill('log')
  await expect(page.locator('.cell:visible h2')).toHaveText(['输出台'])
  await page.locator('#findKit').fill('unlisted')
  await expect(page.locator('#noKit')).toBeVisible()
  await page.locator('#clearSearch').click()
  await expect(cards).toHaveCount(30)
  await page.locator('.views a').last().click()
  await expect(page.locator('#editor')).toBeVisible()
  await expect(page.locator('.cell:visible')).toHaveCount(0)
  await page.locator('.scenes a[href="#states"]').click()
  await expect(page.locator('#treePane')).toBeVisible()
  await page.locator('#toTime').click()
  await expect(page).toHaveURL(/#animation$/)
  await expect(page.locator('#timePane')).toBeVisible()
  await page.goBack()
  await expect(page.locator('#treePane')).toBeVisible()
  await page.locator('.views a').first().click()
  await expect(page).toHaveURL(/#editor-components$/)
  await expect(cards).toHaveCount(30)
})

test('game HUD and embedded examples fit narrow screens and preserve state', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await open(page, '/examples/studio.html#expedition')
  const game = page.locator('#adventure')
  await game.getByRole('button', { name: '月牙' }).click()
  await expect(game.locator('.avatar')).toHaveAttribute('href', '#moon')
  await game.locator('.morsAbility').click()
  await expect(game.getByRole('meter')).toHaveAttribute('aria-valuenow', '1')
  await game.locator('.morsStick').focus()
  await page.keyboard.down('ArrowRight')
  await expect
    .poll(() =>
      game
        .locator('.pilot')
        .evaluate(
          (node) =>
            node.getBoundingClientRect().left -
            node.parentElement.getBoundingClientRect().left -
            node.offsetWidth / 2,
        ),
    )
    .toBeGreaterThan(3)
  await page.keyboard.up('ArrowRight')
  for (const [key, title] of [
    ['workspace', '资源工作台'],
    ['settings', '声音设置'],
  ]) {
    await page.locator('.scenes a[href="#' + key + '"]').click()
    await expect(page.frameLocator('iframe[title="' + title + '"]').locator('main')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  }
  await page.locator('.scenes a[href="#expedition"]').click()
  await expect(game.getByRole('meter')).toHaveAttribute('aria-valuenow', '1')
})

test('tree row highlights clear the connectors and preserve the arrow hit area', async ({ page }) => {
  await open(page, '/examples/studio.html#editor')
  for (const name of ['sceneTree', 'fileTree']) {
    const tree = page.locator('#' + name)
    const selected = tree.locator('[aria-selected=true]')
    const gap = await selected.evaluate((node) => {
      const joint = getComputedStyle(node, '::after')
      const end = node.getBoundingClientRect().left + parseFloat(joint.left) + parseFloat(joint.width)
      const row = node.querySelector('.morsTreeRow')
      return row.getBoundingClientRect().left - end
    })
    expect(gap).toBeGreaterThan(0)
    const toggle = selected.locator('xpath=../..').locator(':scope > .morsTreeRow > .morsTwist')
    await toggle.click()
    await expect(selected).toBeHidden()
    await toggle.click()
    await expect(selected).toBeVisible()
  }
})
test('select keeps its inset chevron on focus and uses the system indicator in forced colors', async ({
  page,
}) => {
  await open(page, '/examples/studio.html#standard')
  const field = page.locator('[data-component=select] select')
  await field.scrollIntoViewIfNeeded()
  const before = await field.boundingBox()
  await field.hover()
  await field.focus()
  await expect(field).toHaveCSS('appearance', 'none')
  await expect(field).toHaveCSS('background-image', /^url\(/)
  expect(await field.boundingBox()).toEqual(before)
  await field.selectOption({ index: 1 })
  await expect(field).toHaveValue('扬声器')
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(field).not.toHaveCSS('appearance', 'none')
  await expect(field).toHaveCSS('background-image', 'none')
})
