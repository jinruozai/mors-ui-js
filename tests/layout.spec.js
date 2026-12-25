import { test, expect } from '@playwright/test'

test('workspace fits each axis independently without rewriting the requested layout', async ({
  page,
}) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const { workbench } = await import('/src/editor/index.js')
    const node = () => document.createElement('div')
    const sample = (preferredSide) => {
      const main = node(),
        left = node(),
        right = node(),
        bottom = node()
      const bench = workbench({ main, left, right, bottom, preferredSide })
      document.body.replaceChildren(bench)
      const layout = bench.getLayout()
      function resize(w, h) {
        bench.style.cssText = 'width:' + w + 'px;height:' + h + 'px'
        bench.measure()
        return [
          main.clientWidth,
          main.clientHeight,
          left.clientWidth,
          right.clientWidth,
          bottom.clientHeight,
        ]
      }
      const sizes = [resize(1200, 760), resize(688, 430), resize(520, 430), resize(340, 164)]
      bench.toggle('bottom')
      const sheet = [
        bottom.hasAttribute('data-overlay'),
        bottom.clientWidth,
        bottom.clientHeight,
        main.clientHeight,
      ]
      sizes.push(resize(1200, 760))
      const restored = bench.getLayout()
      bench.setCollapsed('right', true)
      resize(340, 164)
      bench.toggle('right')
      bench.toggle('right')
      resize(1200, 760)
      const hidden = right.hidden
      bench.destroy()
      return { sizes, sheet, layout, restored, hidden }
    }
    return [sample(), sample('left')]
  })
  for (const [i, { sizes, sheet, layout, restored, hidden }] of result.entries()) {
    expect(sizes).toEqual([
      [638, 546, 246, 304, 208],
      i ? [436, 216, 246, 0, 208] : [378, 216, 0, 304, 208],
      [320, 216, 194, 0, 208],
      [340, 164, 0, 0, 0],
      [638, 546, 246, 304, 208],
    ])
    expect(sheet).toEqual([true, 340, 144, 164])
    expect(restored).toEqual(layout)
    expect(hidden).toBe(true)
  }
})

test('resizing keeps a live edit, selection and scroll, Escape returns to the opener', async ({
  page,
}) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const { workbench } = await import('/src/editor/index.js')
    const main = document.createElement('div'),
      right = document.createElement('div')
    const open = document.createElement('button')
    main.append(open)
    const input = document.createElement('input')
    input.value = 'unchanged'
    input.onblur = () => (input.dataset.blurred = 'yes')
    right.append(input, document.createElement('div'))
    input.style.marginTop = '190px'
    right.lastChild.style.height = '1200px'
    const bench = workbench({ main, right })
    open.onclick = () => bench.toggle('right')
    document.body.replaceChildren(bench)
    bench.style.cssText = 'width:800px;height:360px'
    bench.measure()
    input.focus()
    input.setSelectionRange(2, 5)
    right.scrollTop = 131
    bench.style.width = '360px'
  })
  const panel = page.locator('[data-side=right]'),
    input = panel.locator('input')
  await expect(panel).toHaveAttribute('data-overlay', '')
  for (const width of [800, 360]) {
    await page.locator('.morsWorkbench').evaluate((node, w) => (node.style.width = w + 'px'), width)
    await expect.poll(() => panel.evaluate((el) => el.hasAttribute('data-overlay'))).toBe(width === 360)
    await expect(input).toBeFocused()
    expect(
      await input.evaluate((el) => [
        el.value,
        el.selectionStart,
        el.selectionEnd,
        el.parentElement.scrollTop,
        el.hasAttribute('data-blurred'),
      ]),
    ).toEqual(['unchanged', 2, 5, 131, false])
  }
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(page.locator('.morsWorkbenchMain')).toBeFocused()
  const open = page.locator('button')
  await open.focus()
  await open.press('Enter')
  await expect(panel).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
})

test('narrow container reflows a shared inspector and asset toolbar independently of window width', async ({
  page,
}) => {
  await page.goto('/')
  const results = await page.evaluate(async () => {
    const { editor } = await import('/src/index.js')
    const value = { pos: [2.15, 1.05, 3.1], width: 1.75, color: '#52bbad', name: '屋面' }
    const panel = editor.inspector({
      targets: [value, { ...value, name: '窗台' }],
      defaults: value,
      groups: [
        {
          label: '屋面构件参数',
          fields: [
            { key: 'pos', kind: 'vector', label: 'OverhangOffsetAlongTheMainAxis', linked: true },
            { key: 'width', kind: 'slider', label: '正脊的宽度', max: 10, step: 0.05, unit: 'm' },
            { key: 'name', kind: 'text', label: '材质名称' },
            { key: 'color', kind: 'color', label: '瓦面颜色' },
          ],
        },
      ],
    })
    const browser = editor.collectionBrowser({
      entries: [{ id: 'a', label: '青石台基收边' }],
      view: 'grid',
    })
    document.body.replaceChildren(panel, browser)
    const search = browser.querySelector('input')
    search.value = '青石'
    search.dispatchEvent(new Event('input'))
    const measure = (width, font) => {
      document.documentElement.style.fontSize = font + 'px'
      panel.style.width = browser.style.width = width + 'px'
      const inputs = [...panel.querySelectorAll('.morsVector input')]
      return {
        axis: inputs[0].clientWidth,
        rows: new Set(inputs.map((n) => n.getBoundingClientRect().top)).size,
        range: panel.querySelector('.morsRange').clientWidth,
        search: search.clientWidth,
        query: search.value,
        overflow: [panel, browser].map((el) => el.scrollWidth - el.clientWidth),
      }
    }
    return [measure(242, 16), measure(178, 16), measure(296, 20), measure(420, 16)]
  })
  for (const m of results) {
    expect(m.query).toBe('青石')
    expect(m.overflow).toEqual([0, 0])
    expect(m.axis).toBeGreaterThanOrEqual(36)
  }
  expect(results.map((m) => m.rows)).toEqual([1, 3, 1, 1])
  expect(results[0].range).toBeGreaterThan(140)
  expect(results[0].search).toBeGreaterThan(185)
})

test('popup honors logical alignment, safe edges and resizes with the visible viewport', async ({
  page,
}) => {
  await page.setViewportSize({ width: 690, height: 430 })
  await page.goto('/')
  await page.evaluate(async () => {
    const { popover } = await import('/src/index.js')
    const anchor = document.createElement('button'),
      content = document.createElement('div')
    document.body.replaceChildren(anchor)
    document.body.style.cssText =
      '--mors-safe-left:22px;--mors-safe-top:26px;--mors-safe-right:28px;--mors-safe-bottom:32px'
    anchor.dir = 'rtl'
    anchor.style.cssText = 'position:fixed;left:350px;top:140px;width:90px'
    content.style.cssText = 'width:160px;height:50px'
    popover({ anchor, content })
  })
  const popup = page.locator('.morsFloat')
  await expect(popup).toHaveAttribute('dir', 'rtl')
  expect(await popup.evaluate((el) => el.getBoundingClientRect().right)).toBe(440)
  await popup.evaluate((el) => (el.firstChild.style.cssText = 'width:800px;height:800px'))
  await page.setViewportSize({ width: 312, height: 220 })
  await expect
    .poll(() =>
      popup.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return [r.left, r.top, r.right, r.bottom].map(Math.round)
      }),
    )
    .toEqual([22, 26, 284, 188])
  await page.keyboard.press('Escape')
  await expect(popup).toHaveCount(0)
  await expect(page.locator('button')).toBeFocused()
})

test('the compact catalog retains the detail and restores navigation focus', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 670 })
  await page.goto('/#vectorInput')
  const drawer = page.locator('#drawer'),
    search = page.locator('#find'),
    current = page.locator('#catalog [aria-current]')
  const field = page.locator('#preview .morsVector input').first()
  await field.evaluate((el) => (el.dataset.identity = 'kept'))
  await drawer.click()
  await expect(current).toBeFocused()
  await expect(page.locator('main')).toHaveAttribute('inert', '')
  await current.click()
  await expect(page.locator('h1')).toBeFocused()
  await expect(drawer).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await search.fill('vector')
  await page.keyboard.press('Escape')
  await expect(drawer).toBeFocused()
  await drawer.click()
  await expect(search).toHaveValue('vector')
  await page.getByRole('button', { name: '关闭目录' }).click()
  await expect(drawer).toBeFocused()
  await drawer.click()
  await page.mouse.click(355, 260)
  await expect(drawer).toBeFocused()
  await drawer.click()
  await page.setViewportSize({ width: 1000, height: 750 })
  await expect(drawer).toBeHidden()
  await expect(page.locator('main')).not.toHaveAttribute('inert', '')
  await expect(field).toHaveAttribute('data-identity', 'kept')
  await expect(current).toBeVisible()
})
