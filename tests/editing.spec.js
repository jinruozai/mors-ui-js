import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    window.ui = await import('/src/index.js')
    document.body.replaceChildren()
    document.body.style.cssText = 'display:block;padding:24px'
    window.events = []
    window.historyLog = []
    window.initial = [
      { size: [6, 4, 3], x: 2 },
      { size: [9, 7, 5], x: 7 },
    ]
    window.mount = (field = {}) => {
      const form = ui.editor.inspector({
        targets: initial,
        groups: [
          {
            label: 'Layout',
            collapsible: false,
            fields: [
              { kind: 'vector', key: 'size', label: 'Size', step: 1, ...field },
              { kind: 'number', key: 'x', label: 'Offset', step: 1 },
            ],
          },
        ],
        onChange(key) {
          events.push(form.getTargets().map((t) => t[key]))
        },
        onMutation(e) {
          historyLog.push(e)
        },
      })
      form.style.width = '510px'
      document.body.append(form)
      window.form = form
    }
  })
})

async function drag(page, selector, dx = 4) {
  const box = await page.locator(selector).first().boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y)
  await page.evaluate(() => new Promise(requestAnimationFrame))
}
test('changing one axis preserves every other component and records one mutation', async ({ page }) => {
  await page.evaluate(() => mount())
  const x = page.getByLabel('Size X', { exact: true })
  await x.fill('8')
  await x.press('Enter')
  expect(await page.evaluate(() => historyLog.map((e) => e.targets.map((t) => t.size)))).toEqual([
    [
      [8, 4, 3],
      [8, 7, 5],
    ],
  ])
  expect(await page.evaluate(() => historyLog[0].previous)).toEqual(await page.evaluate(() => initial))
})
test('Escape restores the selection in the last preview, without a commit', async ({ page }) => {
  await page.evaluate(() => mount())
  await drag(page, '[data-key=x] .morsNumber')
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => events.at(-1))).toEqual([2, 7])
  expect(await page.evaluate(() => historyLog)).toEqual([])
})

test('relative drag clamps separately, axis hints survive, typed value remains absolute', async ({
  page,
}) => {
  await page.evaluate(() => mount({ dragMode: 'relative', bounds: [{ max: 14 }] }))
  await drag(page, '[data-key=size] .morsNumber', 6)
  await page.mouse.up()
  expect(await page.evaluate(() => historyLog.map((e) => e.targets.map((t) => t.size)))).toEqual([
    [
      [12, 4, 3],
      [14, 7, 5],
    ],
  ])
  const x = page.getByLabel('Size X', { exact: true })
  await x.fill('10')
  await x.press('Enter')
  await expect(x).not.toHaveAttribute('aria-description', '多值')
  await expect(page.getByLabel('Size Y', { exact: true })).toHaveAttribute('aria-description', '多值')
  expect(await page.evaluate(() => form.getTargets().map((t) => t.size))).toEqual([
    [10, 4, 3],
    [10, 7, 5],
  ])
})
test('linked values are proportional to each original vector, including zero axes', async ({ page }) => {
  await page.evaluate(() => {
    initial[1].size = [0, 7, 5]
    mount({ linked: true })
  })
  const x = page.getByLabel('Size X', { exact: true })
  await x.fill('1')
  await x.press('2')
  await x.press('Enter')
  expect(await page.evaluate(() => form.getTargets().map((t) => t.size))).toEqual([
    [12, 8, 6],
    [12, 19, 17],
  ])
  await x.fill('9')
  await x.press('Escape')
  expect(await page.evaluate(() => events.at(-1))).toEqual([
    [12, 8, 6],
    [12, 19, 17],
  ])
  expect(await page.evaluate(() => historyLog.length)).toEqual(1)
})
test('selection replacement and destruction cut off captured drags, including pending moves', async ({
  page,
}) => {
  await page.evaluate(() => mount())
  await drag(page, '[data-key=x] .morsNumber')
  await page.evaluate(() => form.setTargets([{ size: [1, 2, 3], x: 41 }]))
  await page.mouse.move(400, 120)
  await page.mouse.up()
  await expect(page.getByLabel('Offset')).toHaveValue('41')
  await drag(page, '[data-key=x] .morsNumber')
  await page.evaluate(() => {
    form.destroy()
    form.destroy()
  })
  await page.mouse.up()
  expect(
    await page.evaluate(() => [
      form.getTargets()[0].x,
      historyLog.length,
      document.documentElement.classList.contains('morsScrubbing'),
    ]),
  ).toEqual([41, 0, false])
})
test('failed validation rolls back preview for all targets, including later invalid targets', async ({
  page,
}) => {
  await page.evaluate(() =>
    mount({ dragMode: 'relative', validate: (v) => (v[0] > 15 ? 'Too large' : '') }),
  )
  await drag(page, '[data-key=size] .morsNumber', 4)
  await page.mouse.move(610, 30)
  await page.mouse.up()
  await expect(page.getByRole('alert')).toHaveText('Too large')
  expect(await page.evaluate(() => [historyLog, events.at(-1)])).toEqual([
    [],
    [
      [6, 4, 3],
      [9, 7, 5],
    ],
  ])
})
test('native range cancel stops later pointer moves and keyboard changes still commit', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.range = ui.slider({
      label: 'Scale',
      value: 30,
      onEdit: (e) => events.push(e.phase),
      onCommit: (v) => historyLog.push(v),
    })
    document.body.append(range)
    range.style.width = '400px'
  })
  await drag(page, '.morsRange', 20)
  await page.keyboard.press('Escape')
  await page.mouse.move(280, 41)
  await page.mouse.up()
  expect(await page.evaluate(() => [range.getValue(), historyLog, events.at(-1)])).toEqual([
    30,
    [],
    'cancel',
  ])
  await page.getByRole('slider').press('ArrowRight')
  expect(await page.evaluate(() => [range.getValue(), historyLog, events.at(-1)])).toEqual([
    31,
    [31],
    'commit',
  ])
})
test('number edit boundaries cover input, stepping and cancelled scrubs', async ({ page }) => {
  await page.evaluate(() => {
    document.body.append(
      ui.numberInput({
        label: 'Weight',
        value: 0.25,
        percent: true,
        onEdit: (e) => events.push([e.phase, e.source, e.initialValue, e.value]),
        onCommit: (v) => historyLog.push(v),
      }),
    )
  })
  const field = page.getByLabel('Weight')
  await field.fill('55')
  await field.press('Enter')
  await field.press('ArrowUp')
  await field.blur()
  await drag(page, '.morsNumber', 10)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => historyLog)).toEqual([0.55, 0.56])
  expect(await page.evaluate(() => events.filter((e) => e[0] !== 'update'))).toEqual([
    ['begin', 'input', 0.25, 0.25],
    ['commit', 'input', 0.25, 0.55],
    ['begin', 'step', 0.55, 0.55],
    ['commit', 'step', 0.55, 0.56],
    ['begin', 'drag', 0.56, 0.56],
    ['cancel', 'drag', 0.56, 0.56],
  ])
})
test('Escape restores requested panel width when actual width was limited', async ({ page }) => {
  await page.evaluate(() => {
    const node = () => document.createElement('div')
    window.bench = ui.editor.workbench({
      main: node(),
      left: node(),
      right: node(),
      sizes: { left: 520 },
    })
    bench.style.cssText = 'width:820px;height:400px'
    document.body.append(bench)
    bench.measure()
  })
  await drag(page, '[data-edge=left]', -30)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => bench.getLayout().sizes.left)).toBe(520)
})

test('an unrelated patch during a preview survives cancel and preserves the gesture', async ({
  page,
}) => {
  await page.evaluate(() => mount())
  await drag(page, '[data-key=size] .morsNumber', 4)
  await page.evaluate(() => form.setValue({ x: 19 }))
  expect(await page.evaluate(() => form.getTargets().map((t) => t.size[0]))).toEqual([10, 10])
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => form.getTargets())).toEqual([
    { size: [6, 4, 3], x: 19 },
    { size: [9, 7, 5], x: 19 },
  ])
})

test('nested array and struct cells retain untouched siblings, Escape never creates history', async ({
  page,
}) => {
  await page.evaluate(() => {
    initial.forEach((target, i) => (target.size = [{ width: i + 1, token: i }]))
    mount({ kind: 'array' })
  })
  const selector = '[data-key=size] .morsNumber'
  await drag(page, selector, 8)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => historyLog)).toEqual([])
  const width = page.getByLabel('width', { exact: true })
  await width.fill('3')
  await width.press('4')
  await width.press('Enter')
  expect(await page.evaluate(() => historyLog.map((e) => e.targets.map((t) => t.size[0])))).toEqual([
    [
      { width: 34, token: 0 },
      { width: 34, token: 1 },
    ],
  ])
})
test('path fields commit once and text edits roll back on cancel', async ({ page }) => {
  await page.evaluate(() => {
    initial[0].size = 'door'
    initial[1].size = 'window'
    mount({ kind: 'path' })
  })
  const field = page.getByRole('textbox')
  await field.fill('stairs')
  await field.press('Escape')
  expect(await page.evaluate(() => events.at(-1))).toEqual(['door', 'window'])
  await field.fill('shelf')
  await field.press('Enter')
  await field.blur()
  expect(await page.evaluate(() => historyLog.map((e) => e.value))).toEqual(['shelf'])
})

test('the public multi-edit example supports live previews, undo and redo', async ({ page }) => {
  await page.goto('/?demo#propertyForm')
  const x = page.getByLabel('尺寸 X', { exact: true })
  await x.fill('8')
  await expect(page.getByText('8 × 7 × 5 m')).toBeVisible()
  await x.press('Enter')
  await page.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(page.getByText('9 × 7 × 5 m')).toBeVisible()
  await page.getByRole('button', { name: '重做', exact: true }).click()
  await expect(page.getByText('8 × 4 × 3 m')).toBeVisible()
})

test('typing the first target value unifies only the chosen axis, typing then stepping commits once', async ({
  page,
}) => {
  await page.evaluate(() => mount())
  const x = page.getByLabel('Size X', { exact: true })
  await x.fill('6')
  await x.press('Enter')
  expect(await page.evaluate(() => form.getTargets().map((t) => t.size))).toEqual([
    [6, 4, 3],
    [6, 7, 5],
  ])
  const number = page.getByLabel('Offset')
  await number.fill('4')
  await number.press('ArrowUp')
  await number.press('Enter')
  expect(await page.evaluate(() => historyLog.map((e) => e.value))).toEqual([[6, 4, 3], 5])
})
test('one edit boundary when text is followed by a numeric step and blur', async ({ page }) => {
  await page.evaluate(() =>
    document.body.append(
      ui.numberInput({ label: 'Count', value: 2, onCommit: (n) => historyLog.push(n) }),
    ),
  )
  const n = page.getByLabel('Count')
  await n.fill('4')
  await n.press('ArrowUp')
  await n.press('Tab')
  expect(await page.evaluate(() => historyLog)).toEqual([5])
})
test('an async picker cannot update a new selection or open a preview after teardown', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.pending = []
    initial[0].size = 'door'
    initial[1].size = 'window'
    mount({
      kind: 'filePath',
      onBrowse: () => new Promise((resolve) => pending.push(resolve)),
      preview: (path) => {
        events.push(path)
        return document.createTextNode(path)
      },
    })
  })
  const browse = page.getByRole('button', { name: '浏览' })
  await browse.click()
  await page.evaluate(() => {
    form.setTargets([{ size: 'stairs', x: 3 }])
    pending.shift()('stale-1')
  })
  await expect(page.getByRole('textbox')).toHaveValue('stairs')
  await browse.click()
  await page.evaluate(() => {
    form.destroy()
    pending.shift()('stale-2')
  })
  expect(await page.evaluate(() => [events, historyLog])).toEqual([['door', 'stairs'], []])
})
test('window blur cancels a captured edit and removes the global scrub cursor', async ({ page }) => {
  await page.evaluate(() => mount())
  await drag(page, '[data-key=x] .morsNumber')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  expect(
    await page.evaluate(() => [
      events.at(-1),
      historyLog,
      document.documentElement.classList.contains('morsScrubbing'),
    ]),
  ).toEqual([[2, 7], [], false])
})

test('selection changes mount only shared fields and preserve the filter and disclosure state', async ({
  page,
}) => {
  await page.evaluate(() => {
    window.form = ui.editor.propertyForm({
      targets: [],
      groups: [
        {
          label: 'Layout',
          open: false,
          fields: [
            { kind: 'vector', key: 'size', label: 'Size' },
            { kind: 'toggle', key: 'roof', label: 'Roof' },
            { kind: 'number', key: 'pitch', label: 'Pitch', visibleWhen: (t) => t.roof },
          ],
        },
      ],
    })
    document.body.append(form)
  })
  const group = page.locator('details')
  await expect(group).toBeHidden()
  await page.evaluate(() => {
    form.setFilter('size')
    form.setTargets([{ size: [1, 2], roof: true, pitch: 42 }])
  })
  await expect(page.locator('.morsVector input')).toHaveCount(2)
  await expect(page.getByLabel('Pitch')).toBeHidden()
  await page.evaluate(() => form.setFilter(''))
  await expect(group).toHaveJSProperty('open', false)
  await page.locator('summary').click()
  await expect(page.getByLabel('Pitch')).toHaveValue('42')
  await page.getByRole('switch').click()
  await expect(page.getByLabel('Pitch')).toBeHidden()
  await page.evaluate(() => form.setTargets([{ size: [7, 8, 9], roof: true }]))
  await expect(page.getByLabel('Size Z')).toHaveValue('9')
  await expect(page.getByLabel('Pitch')).toHaveCount(0)
  await page.evaluate(() => form.setTargets([{ size: [1, 2] }, { size: [3, 4, 5], pitch: 6 }]))
  await expect(group).toBeHidden()
  await page.evaluate(() => {
    form.destroy()
    form.setTargets(initial)
  })
  await expect(group).toBeHidden()
})

test('array actions preserve each target including nested arrays and reject absent rows', async ({
  page,
}) => {
  await page.evaluate(() => {
    initial[0].size = [[1, 2], [3]]
    initial[1].size = [[7, 8], [9]]
    mount({ kind: 'array', createItem: () => [4] })
    const a = form.querySelector('.morsCollection')
    a.querySelector('.morsCollection').move(1, 0)
    a.move(0, 1)
    a.insert([4])
    a.remove(0)
  })
  expect(await page.evaluate(() => historyLog.map((m) => m.targets.map((t) => t.size)))).toEqual([
    [
      [[2, 1], [3]],
      [[8, 7], [9]],
    ],
    [
      [[3], [2, 1]],
      [[9], [8, 7]],
    ],
    [
      [[3], [2, 1], [4]],
      [[9], [8, 7], [4]],
    ],
    [
      [[2, 1], [4]],
      [[8, 7], [4]],
    ],
  ])
  await page.evaluate(() => {
    form.setTargets([{ size: [1, 2] }, { size: [3] }])
    form.querySelector('.morsCollection').remove(1)
  })
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await page.evaluate(() => form.getTargets().map((t) => t.size))).toEqual([[1, 2], [3]])
})

test('dictionary rename and removal preserve each selected value', async ({ page }) => {
  await page.evaluate(() => {
    initial[0].size = { a: 1, b: 2 }
    initial[1].size = { a: 7, b: 8 }
    mount({ kind: 'dict' })
  })
  const key = page.getByLabel('键名').first()
  await key.fill('c')
  await key.blur()
  await page.getByRole('button', { name: '删除' }).last().click()
  expect(await page.evaluate(() => historyLog.map((m) => m.targets.map((t) => t.size)))).toEqual([
    [
      { c: 1, b: 2 },
      { c: 7, b: 8 },
    ],
    [{ c: 1 }, { c: 7 }],
  ])
})
test('a change callback can replace selection without committing to its successor', async ({ page }) => {
  const result = await page.evaluate(() => {
    const f = ui.editor.propertyForm({
      targets: [{ id: 1, on: false }],
      groups: [{ label: 'Test', fields: [{ key: 'on', kind: 'toggle', label: 'Active' }] }],
      onChange() {
        f.setTargets([{ id: 2, on: false }])
      },
      onMutation: (e) => historyLog.push(e),
    })
    document.body.append(f)
    f.querySelector('input').click()
    return [f.getTargets(), historyLog]
  })
  expect(result).toEqual([[{ id: 2, on: false }], []])
})

test('no history for a restored nested value and no cross-key writes between mismatched arrays', async ({
  page,
}) => {
  await page.evaluate(() => {
    initial[0].size = [{ id: 'a', width: 3 }]
    initial[1].size = [{ id: 'b', width: 4 }]
    mount({ kind: 'array', itemKey: (v) => v.id })
  })
  const width = page.getByLabel('width', { exact: true })
  await width.fill('5')
  await width.press('Enter')
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await page.evaluate(() => form.getTargets())).toEqual(await page.evaluate(() => initial))
  await page.evaluate(() => form.setTargets([initial[0]]))
  await width.fill('4')
  await width.fill('3')
  await width.press('Enter')
  expect(await page.evaluate(() => historyLog)).toEqual([])
})
