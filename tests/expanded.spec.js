import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    window.ui = await import('/src/index.js')
    document.body.replaceChildren()
    document.body.style.cssText = 'display:block;padding:24px'
  })
})

test('virtual tree keeps a bounded viewport and selects across mounted ranges', async ({ page }) => {
  const counts = await page.evaluate(async () => {
    const children = Array.from({ length: 10000 }, (_, i) => ({ id: String(i), label: 'Item ' + i }))
    const t = ui.editor.sceneTree({
      items: [{ id: 'root', label: 'Root', children }],
      expanded: ['root'],
      virtual: true,
      height: 160,
      rowHeight: 32,
      multi: true,
      relationshipLines: 'selected',
    })
    document.body.append(t)
    await new Promise(requestAnimationFrame)
    const count = () => t.querySelectorAll('[role=treeitem]').length
    const before = count()
    t.reveal('9000', { focus: true })
    return [before, count(), t.scrollTop]
  })
  expect(counts[0]).toBeLessThanOrEqual(14)
  expect(counts[1]).toBeLessThanOrEqual(14)
  expect(counts[2]).toBeGreaterThan(280000)
  const t = page.getByRole('tree')
  await t.locator('[data-id="9000"] .morsTreeLabel').click()
  await t.locator('[data-id="8997"] .morsTreeLabel').click({ modifiers: ['ControlOrMeta'] })
  expect(await t.evaluate((el) => el.getSelection())).toEqual(['9000', '8997'])
  await t.locator('[data-id="8999"] .morsTreeLabel').click({ modifiers: ['Shift'] })
  expect(await t.evaluate((el) => el.getSelection())).toEqual(['8997', '8998', '8999'])
  await t.press('End')
  await t.press('Enter')
  expect(await t.evaluate((el) => el.getValue())).toBe('9999')
  await t.evaluate((el) => el.setFilter('Item 9000'))
  await expect(t.getByRole('treeitem')).toHaveCount(2)
  await t.evaluate((el) => el.destroy())
})

test('async tree cancels obsolete requests and rejects cyclic drops', async ({ page }) => {
  await page.evaluate(() => {
    const t = ui.tree({
      items: [{ id: 'stale', label: 'Stale', hasChildren: true }],
      expanded: ['stale'],
      loadChildren: ({ id }, signal) =>
        id === 'stale'
          ? new Promise((resolve) => {
              signal.onabort = () => {
                window.cancelled = true
                resolve([{ id: 'late', label: 'Late' }])
              }
            })
          : [{ id: 'leaf', label: 'Leaf' }],
      onDrop: (to, position, from) => (window.drop = [from.id, position, to.id]),
    })
    document.body.append(t)
    queueMicrotask(() => {
      t.setItems([
        { id: 'root', label: 'Root', hasChildren: true },
        { id: 'dest', label: 'Dest' },
      ])
      t.setExpanded(['root'])
    })
  })
  await expect(page.getByText('Leaf')).toBeVisible()
  await expect(page.getByText('Late')).toHaveCount(0)
  expect(await page.evaluate(() => window.cancelled)).toBe(true)
  await page.getByText('Root').dragTo(page.getByText('Leaf'))
  expect(await page.evaluate(() => window.drop)).toBeUndefined()
  await page.getByText('Leaf').dragTo(page.getByText('Dest'))
  expect(await page.evaluate(() => window.drop)).toEqual(['leaf', 'inside', 'dest'])
})

test('menu focus tracks checked items, skips disabled items and restores anchor', async ({ page }) => {
  await page.evaluate(() => {
    document.body.append(
      ui.choiceMenu({
        label: 'Mode',
        options: [
          { label: 'One', value: 1 },
          { label: 'Two', value: 2 },
          { label: 'Three', value: 3, disabled: true },
        ],
        value: 2,
      }),
    )
  })
  const b = page.locator('.morsChoiceMenu')
  await b.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Two' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  expect(await b.evaluate((el) => el.getValue())).toBe(1)
  await b.click()
  await page.keyboard.press('Escape')
  await expect(b).toBeFocused()
  await expect(page.getByRole('menu')).toHaveCount(0)
})

test('grid batches typed paste, preserves input rows and releases offscreen editing', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.original = Array.from({ length: 500 }, (_, i) => ({ id: i, name: 'Item ' + i, hp: 1 }))
    window.events = []
    document.body.append(
      ui.editor.dataGrid({
        rows: original,
        height: 128,
        columns: [
          { key: 'id', label: 'ID', readOnly: true },
          { key: 'name', label: 'Name' },
          { key: 'hp', label: 'HP' },
        ],
        onCommit: (rows, edits) => events.push(edits.length),
      }),
    )
  })
  const grid = page.getByRole('grid')
  const body = grid.locator('.morsGridBody')
  await body.evaluate((el) => {
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/plain', '9\t<img>\t35\n8\tMoon\tbad')
    // Firefox constructs a fresh, empty clipboard for synthetic ClipboardEvent.
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(paste, 'clipboardData', { value: clipboardData })
    el.dispatchEvent(paste)
  })
  expect(await grid.evaluate((el) => el.getRows().slice(0, 2))).toEqual([
    { id: 0, name: '<img>', hp: 35 },
    { id: 1, name: 'Moon', hp: 1 },
  ])
  await expect(grid.locator('img')).toHaveCount(0)
  await grid.getByText('Moon').dblclick()
  await grid.getByRole('textbox').fill('Ice')
  await page.keyboard.press('Enter')
  await grid.getByText('Ice').dblclick()
  await body.evaluate((el) => (el.scrollTop = 10000))
  await expect(grid.getByRole('textbox')).toHaveCount(0)
  await grid.evaluate((el) => el.select(320, 1))
  await body.press('F2')
  await expect(grid.getByRole('textbox')).toHaveValue('Item 320')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => [events, original[1].name])).toEqual([[3, 1], 'Item 1'])
})

test('inspector validates nested edits, multi-target reset and immutable history', async ({ page }) => {
  await page.evaluate(() => {
    window.targets = [{ stats: { name: 'Tea', hp: 1 } }, { stats: { name: 'Ice', hp: 2 } }]
    window.changes = []
    document.body.append(
      ui.editor.inspector({
        targets,
        defaults: { stats: { name: 'Default' } },
        groups: [
          {
            label: 'Data',
            fields: [
              {
                key: 'stats.name',
                kind: 'text',
                label: 'Name',
                validate: (v) => (!v ? 'Required' : ''),
              },
            ],
          },
        ],
        onMutation: (e) => changes.push(e),
      }),
    )
  })
  const name = page.getByRole('textbox')
  await expect(page.getByText('多值')).toBeVisible()
  await name.fill('')
  await name.blur()
  await expect(page.getByRole('alert')).toHaveText('Required')
  await name.fill('Star')
  await name.blur()
  await page.getByRole('button', { name: '重置 Name' }).click()
  expect(await page.evaluate(() => changes.map((e) => e.targets.map((v) => v.stats.name)))).toEqual([
    ['Star', 'Star'],
    ['Default', 'Default'],
  ])
  expect(await page.evaluate(() => targets.map((v) => v.stats.name))).toEqual(['Tea', 'Ice'])
  expect(
    await page.locator('.morsInspector').evaluate((el) => el.getTargets().map((v) => v.stats.hp)),
  ).toEqual([1, 2])
})

test('collection editors report nested changes and reorder without mutating input', async ({ page }) => {
  await page.evaluate(() => {
    const v = [{ title: 'Moon' }, { title: 'Star' }]
    const array = ui.arrayEditor({
      value: v,
      itemKey: (item) => item.title,
      onChange: (next, path) => (window.change = { v, next, path }),
    })
    document.body.append(array)
    const second = array.querySelectorAll('.morsEntry')[1]
    array.moveByKey('Star', 0)
    if (second !== array.querySelector('.morsEntry'))
      throw Error('Reorder should retain existing controls')
  })
  await page.getByRole('textbox').first().fill('Sun')
  expect(await page.evaluate(() => window.change)).toEqual({
    v: [{ title: 'Moon' }, { title: 'Star' }],
    next: [{ title: 'Sun' }, { title: 'Moon' }],
    path: [0, 'title'],
  })
})

test('resource picker shares drag data with browser, docks restore live pane content', async ({
  page,
}) => {
  await page.evaluate(() => {
    const items = [
      { id: 'a', label: 'Star', path: 'res://star' },
      { id: 'b', label: 'Moon', path: 'res://moon' },
    ]
    const picker = ui.editor.resourceField({ label: 'Texture', items, value: 'a' })
    const dock = ui.editor.dockLayout({
      panes: [
        { id: 'files', label: 'Files', content: ui.editor.fileBrowser({ entries: items }) },
        { id: 'props', label: 'Props', content: picker, side: 1 },
      ],
    })
    document.body.append(dock)
  })
  const picker = page.locator('.morsResource')
  await page.getByRole('option', { name: 'Moon' }).dragTo(picker)
  await expect(picker).toHaveText('Moon')
  await page.locator('.morsDock').evaluate((dock) => {
    const layout = dock.getLayout()
    dock.move('props', 0)
    dock.setLayout(layout)
  })
  await expect(picker).toHaveText('Moon')
  await picker.click()
  await page.getByRole('searchbox').last().fill('star')
  await page.keyboard.press('Enter')
  await expect(picker).toHaveText('Star')
})

test('formatted numbers and alpha gradients round-trip public values', async ({ page }) => {
  await page.evaluate(() => {
    document.body.append(
      ui.numberInput({ radix: 'hex', value: 255, label: 'Mask' }),
      ui.numberInput({ percent: true, value: 0.29, label: 'Ratio' }),
      ui.editor.gradientInput({
        alpha: true,
        value: {
          stops: [
            { pos: 0, color: '#00000000' },
            { pos: 1, color: '#ffffff' },
          ],
        },
      }),
    )
  })
  const mask = page.getByLabel('Mask')
  await expect(mask).toHaveValue('FF')
  await mask.fill('10')
  await mask.press('Enter')
  await expect(page.getByLabel('Ratio')).toHaveValue('29')
  expect(
    await page
      .locator('.morsNumber')
      .first()
      .evaluate((el) => el.getValue()),
  ).toBe(16)
  await page.getByRole('button', { name: '添加色标' }).click()
  expect(await page.locator('.morsGradientInput').evaluate((el) => el.getValue().stops[1])).toEqual({
    pos: 0.5,
    color: '#80808080',
  })
})

test('combobox shares popup placement and supports replacing choices and free text', async ({
  page,
}) => {
  await page.evaluate(() => {
    const c = ui.combobox({ options: ['A', 'B'], value: 'Initial', freeText: true })
    document.body.append(c)
  })
  const field = page.getByRole('combobox')
  await expect(field).toHaveValue('Initial')
  await field.fill('Sun')
  await field.press('Enter')
  await expect(field).toHaveValue('Sun')
  await page.locator('.morsCombo').evaluate((c) => c.setOptions(['Moon', 'Sunrise']))
  await field.click()
  await expect(field).toHaveAttribute('aria-expanded', 'true')
  await page.getByRole('option', { name: 'Moon' }).click()
  await expect(field).toHaveAttribute('aria-expanded', 'false')
  await expect(field).toHaveValue('Moon')
  await expect(page.locator('.morsFloat')).toHaveCount(0)
})
test('data editor connects shared grid, inspector, undo, review and scene navigation', async ({
  page,
}) => {
  await page.goto('/examples/studio.html#sheet')
  const sheet = page.locator('#sheet')
  await sheet.getByText('静海月牙', { exact: true }).click()
  const name = page.locator('#sheetInspector').getByRole('textbox', { name: '名称' })
  await expect(name).toHaveValue('静海月牙')
  await name.fill('月桂')
  await name.blur()
  const cell = sheet.locator('[data-row="1"][data-col="1"]')
  await expect(cell).toHaveText('月桂')
  await sheet.getByRole('button', { name: '撤销' }).click()
  await expect(cell).toHaveText('静海月牙')
  await sheet.getByRole('button', { name: '重做' }).click()
  await sheet.getByRole('button', { name: '审阅变更' }).click()
  const review = page.getByRole('dialog', { name: '审阅变更' })
  await review.getByRole('button', { name: /1002/ }).click()
  await review.getByRole('button', { name: '应用' }).click()
  await expect(sheet.getByRole('button', { name: '审阅变更' })).toBeDisabled()
  await page.setViewportSize({ width: 375, height: 810 })
  await page.locator('#documentTabs').getByText('场景').click()
  await page.locator('#documentTabs').getByText('道具表').click()
  await expect(cell).toHaveText('月桂')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
})
test('studio reuses live keyframes and transition paths while dragging', async ({ page }) => {
  await page.goto('/examples/studio.html#animation')
  async function move(locator, dx, dy) {
    const box = await locator.boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await locator.evaluate((node) => (window.dragging = node))
    await page.mouse.move(x + dx, y + dy, { steps: 4 })
    expect(await locator.evaluate((node) => window.dragging === node)).toBe(true)
    await page.mouse.up()
  }
  const point = page.locator('#lanes .morsKeyframe').nth(1)
  await expect(point).toBeVisible()
  await move(point, -20, 0)
  await page.locator('#toTree').click()
  const path = page.locator('#wires .edgeLink .wire').first()
  await path.evaluate((link) => (window.link = link))
  const before = await path.getAttribute('d')
  await move(page.locator('#stateNodes .morsStateNode').nth(1), 12, 10)
  expect(await path.evaluate((link) => window.link === link)).toBe(true)
  await expect(path).not.toHaveAttribute('d', before)
})

test('file inputs reject mismatched files and preview leases are released', async ({ page }) => {
  const result = await page.evaluate(() => {
    const events = []
    const input = ui.fileInput({
      multiple: true,
      accept: '.png,image/webp',
      onReject: () => events.push('reject'),
    })
    const send = (...names) => {
      const dataTransfer = new DataTransfer()
      names.forEach((name) => dataTransfer.items.add(new File([''], name)))
      input.dispatchEvent(new DragEvent('drop', { dataTransfer }))
    }
    send('invalid.txt')
    send('A.png', 'B.PNG', 'C.txt')
    const preview = ui.editor.filePathInput({
      value: 'a',
      preview: (path) => ({ node: ui.text({ text: path }), dispose: () => events.push(path) }),
    })
    preview.setValue('b')
    preview.destroy()
    return [events, input.getValue().map((f) => f.name)]
  })
  expect(result).toEqual([
    ['reject', 'a', 'b'],
    ['A.png', 'B.PNG'],
  ])
})

test('tab moves, closes, adds and restores a cached input', async ({ page }) => {
  const result = await page.evaluate(() => {
    const input = ui.input({ value: 'Draft' })
    const tabs = ui.tabs({
      closable: true,
      items: [
        { value: 'a', label: 'A', content: () => input },
        { value: 'b', label: 'B', content: 'B' },
      ],
    })
    tabs.move(0, 1)
    tabs.add({ value: 'c', label: 'C', content: 'C' })
    tabs.close('c')
    return [
      tabs.getValue(),
      tabs.querySelector('input') === input,
      tabs.querySelectorAll('[data-tab]').length,
    ]
  })
  expect(result).toEqual(['a', true, 2])
})

test('tabs skip disabled items, keep mounted editors and dispose only factory contents', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.calls = []
    const external = Object.assign(document.createElement('div'), {
      destroy: () => calls.push('external'),
    })
    window.tabset = ui.tabs({
      closable: true,
      label: 'Parts',
      items: [
        { label: 'A', value: 'a', disabled: true, content: 'a' },
        {
          label: 'B',
          value: 'b',
          content: () =>
            Object.assign(document.createElement('div'), { destroy: () => calls.push('b') }),
        },
        { label: 'C', value: 'c', content: external },
      ],
    })
    document.body.append(tabset)
  })
  const b = page.getByRole('tab', { name: 'B' }),
    c = page.getByRole('tab', { name: 'C' })
  await expect(b).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toHaveAccessibleName('B')
  await b.press('End')
  await expect(c).toBeFocused()
  await c.press('ArrowRight')
  await expect(b).toBeFocused()
  await page.evaluate(() => tabset.move(1, 2))
  await expect(b).toHaveAttribute('data-tab', '2')
  await b.press('Delete')
  await expect(c).toBeFocused()
  expect(
    await page.evaluate(() => {
      tabset.destroy()
      tabset.destroy()
      return calls
    }),
  ).toEqual(['b'])
})

test('Escape belongs to active input before inner and outer surfaces, IME is left alone', async ({
  page,
}) => {
  await page.evaluate(() => {
    const trigger = ui.button({ label: 'Open' })
    document.body.append(trigger)
    const inner = ui.button({ label: 'Child' })
    ui.popover({ anchor: trigger, content: inner })
    const number = ui.numberInput({ label: 'Offset', value: 2, onCommit: () => {} })
    ui.popover({ anchor: inner, content: number })
  })
  const f = page.getByLabel('Offset')
  await f.fill('6')
  await f.dispatchEvent('keydown', { key: 'Escape', isComposing: true })
  await expect(f).toHaveValue('6')
  await f.press('Escape')
  await expect(f).toHaveValue('2')
  await expect(page.locator('.morsFloat')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(page.getByText('Child')).toBeFocused()
  await expect(page.locator('.morsFloat')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(page.getByText('Open')).toBeFocused()
})

test('add-button tabs insert before their content and stay keyboard accessible', async ({ page }) => {
  await page.evaluate(() => {
    document.body.append(
      ui.tabs({
        items: [],
        label: 'Documents',
        onAdd: () => ({ value: 1, label: 'One', content: 'First' }),
      }),
    )
  })
  await page.getByRole('button', { name: '添加标签' }).click()
  await expect(page.getByRole('tab', { name: 'One' })).toBeFocused()
  await expect(page.getByRole('tabpanel')).toHaveText('First')
})
