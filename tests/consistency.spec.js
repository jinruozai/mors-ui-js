import { test, expect } from '@playwright/test'

// Width belongs to the host. Field metrics and interaction feedback belong to the component.
function appearance(root) {
  const read = (selector, extra = []) => {
    const node = root.querySelector(selector)
    if (!node) return null
    const style = getComputedStyle(node)
    return Object.fromEntries(
      [
        'height',
        'fontFamily',
        'fontSize',
        'fontWeight',
        'padding',
        'gap',
        'color',
        'backgroundColor',
        'border',
        'borderRadius',
        'boxShadow',
        ...extra,
      ].map((k) => [k, style[k]]),
    )
  }
  return {
    number: read('.morsNumber'),
    axis: read('.morsAxis', ['width']),
    input: read('input'),
    link: read('.morsButton', ['width']),
    icon: read('.morsButton svg', ['width']),
  }
}

test('compact vector controls share the same appearance across docs, gallery and workspace', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const reference = {}
  for (const [url, host] of [
    ['/#vectorInput', '#preview'],
    ['/#inspector', '#preview'],
    ['/#propertyForm', '#preview'],
    ['/examples/studio.html#editor', '#properties'],
    ['/examples/studio.html#editor-components', '[data-component=propertyForm]'],
    ['/examples/studio.html#standard', '[data-component=vectorInput]'],
  ]) {
    await page.goto(url)
    await page.locator(host).first().scrollIntoViewIfNeeded()
    const vector = page.locator(host + ' .morsVector').first()
    await expect(vector).toBeVisible()
    await page.mouse.move(0, 0)
    for (const mode of ['idle', 'hover', 'focus']) {
      if (mode === 'hover') await vector.locator('.morsAxis').first().hover()
      if (mode === 'focus') {
        await page.mouse.move(0, 0)
        await vector.locator('input').first().focus()
      }
      const { link, icon, ...field } = await vector.evaluate(appearance)
      reference[mode] ??= { link, icon, field }
      const expected = reference[mode]
      expect(field, url + ' ' + mode).toEqual(expected.field)
      if (link) {
        // The pressed state is intentionally different in the scale example.
        expect([link.width, link.height, icon.width, icon.height]).toEqual([
          expected.link.width,
          expected.link.height,
          expected.icon.width,
          expected.icon.height,
        ])
      }
    }
  }
})

test('inspector slider readout and toggle use the same compact controls in each host', async ({
  page,
}) => {
  let reference
  for (const [url, host] of [
    ['/#inspector', '#preview'],
    ['/examples/studio.html#editor', '#properties'],
    ['/examples/studio.html#editor-components', '[data-component=inspector]'],
  ]) {
    await page.goto(url)
    await page.locator(host).scrollIntoViewIfNeeded()
    const snapshot = await page
      .locator(host + ' .morsInspector')
      .first()
      .evaluate((root) =>
        ['.morsSlider .morsRange', '.morsSlider .morsNumber', '.morsSuffix', '.morsSwitch'].map(
          (selector) => {
            const node = root.querySelector(selector)
            const s = getComputedStyle(node)
            return [
              selector,
              node.type === 'range' ? null : s.width,
              s.height,
              s.fontSize,
              s.padding,
              s.borderRadius,
              s.color,
              s.gap,
            ]
          },
        ),
      )
    reference ??= snapshot
    expect(snapshot, url).toEqual(reference)
  }
})

test('mixed axes keep their identity and values, including after selection changes', async ({
  page,
}) => {
  await page.goto('/')
  const result = await page.evaluate(async () => {
    const ui = await import('/src/index.js')
    const events = []
    const vec = ui.vectorInput({
      value: [1, 2, 3],
      labels: ['Z', 'X', 'Y'],
      onChange: (v) => events.push(v),
    })
    const form = ui.editor.inspector({
      targets: [{ pos: [4, 2, 1] }, { pos: [4, 3, 1] }],
      groups: [{ label: 'Transform', fields: [{ kind: 'vector', key: 'pos', label: 'Position' }] }],
    })
    document.body.replaceChildren(vec, form)
    const colors = (node) =>
      Array.from(node.querySelectorAll('.morsAxis'), (a) => getComputedStyle(a).color)
    const markers = (node) =>
      Array.from(node.querySelectorAll('input'), (i) => i.getAttribute('aria-description'))
    const [x, y, z] = colors(form)
    vec.setMixed([true, false, true])
    const marked = markers(vec)
    const custom = colors(vec)
    vec.setMixed([])
    const mixed = markers(form)
    form.setTargets([{ pos: [1, 2, 3] }])
    return {
      alias: ui.editor.inspector === ui.editor.propertyForm,
      identity: new Set([x, y, z]).size === 3 && custom.join() === [z, x, y].join(),
      marked,
      mixed,
      cleared: [markers(vec), markers(form)],
      events,
      values: vec.getValue(),
    }
  })
  expect(result).toEqual({
    alias: true,
    identity: true,
    marked: ['多值', null, '多值'],
    mixed: [null, '多值', null],
    cleared: [
      [null, null, null],
      [null, null, null],
    ],
    events: [],
    values: [1, 2, 3],
  })
})

test('vector columns and narrow four-axis layouts keep fields accessible without host CSS', async ({
  page,
}) => {
  await page.goto('/')
  const layouts = await page.evaluate(async () => {
    const { vectorInput } = await import('/src/index.js')
    document.body.replaceChildren()
    return [
      [2, 90, 'column'],
      [3, 220, 'row', false],
      [4, 220, 'row'],
      [4, 220, 'row', true],
      [4, 380, 'row', false],
    ].map(([count, width, layout, linked]) => {
      const el = vectorInput({ value: Array(count).fill(1), size: 'compact', layout, linked })
      el.style.width = width + 'px'
      document.body.append(el)
      const inputs = Array.from(el.querySelectorAll('input'), (input) => input.getBoundingClientRect())
      const button = el.querySelector('button')?.getBoundingClientRect()
      const axes = Array.from(el.querySelectorAll('.morsNumber'), (axis) => axis.getBoundingClientRect())
      const joined = Array.from(el.querySelectorAll('.morsNumber')).every((axis, i) => {
        const box = axes[i],
          prev = axes[i - 1],
          next = axes[i + 1]
        const start = box.top !== prev?.top,
          end = box.top !== next?.top
        const css = getComputedStyle(axis)
        return (
          (start || box.left === prev.right) &&
          parseFloat(css.borderTopLeftRadius) > 0 === start &&
          parseFloat(css.borderBottomLeftRadius) > 0 === start &&
          parseFloat(css.borderTopRightRadius) > 0 === end &&
          parseFloat(css.borderBottomRightRadius) > 0 === end
        )
      })
      return [
        new Set(inputs.map((rect) => rect.top)).size,
        joined,
        el.scrollWidth <= width,
        inputs.every(
          (rect) => rect.width > 30 && rect.height > 0 && (!button || rect.right <= button.left),
        ),
      ]
    })
  })
  expect(layouts).toEqual([2, 1, 2, 2, 1].map((rows) => [rows, true, true, true]))
})

test('gallery pairs the actual joystick with a column vector and uses standard split grips', async ({
  page,
}) => {
  await page.goto('/examples/studio.html#game')
  const stick = page.locator('[data-component=joystick] .morsStick')
  const x = page.locator('[data-component=joystick] .morsVector input').first()
  await stick.focus()
  await page.keyboard.down('ArrowRight')
  await expect(x).toHaveValue('1')
  await page.keyboard.up('ArrowRight')
  await expect(x).toHaveValue('0')
  await page.locator('.areas [data-area=standard]').click()
  for (const [name, selector] of [
    ['tabs', '.morsTabs [data-tab]'],
    ['disclosure', 'details'],
    ['radioGroup', 'input[type=radio]'],
    ['check', 'input[type=checkbox]'],
  ]) {
    await expect(page.locator('[data-component=' + name + '] ' + selector).first()).toBeAttached()
  }
  const folded = page.locator('[data-component=disclosure] .morsVector input').first()
  expect((await folded.boundingBox()).width).toBeGreaterThan(30)
  const grip = page.locator('[data-component=split] .morsGrip')
  await grip.press('End')
  await expect(grip).toHaveAttribute('aria-valuenow', '72')
  await grip.dblclick()
  await expect(grip).toHaveAttribute('aria-valuenow', '45')
})

test('plain buttons retain a flat surface across sizes and interaction states', async ({ page }) => {
  await page.goto('/examples/studio.html#standard')
  await page.locator('#openLab').click()
  const options = page.locator('#labOptions')
  await options.getByText('普通', { exact: true }).click()
  const plain = page.locator('.labPreview .morsButton.plain')
  await expect(page.locator('#labCode')).toContainText('"tone":"plain"')
  const surface = () =>
    plain.evaluate((b) => {
      const s = getComputedStyle(b)
      return [
        s.borderTopWidth,
        s.backgroundImage,
        s.boxShadow,
        getComputedStyle(b, '::before').content,
        getComputedStyle(b, '::after').content,
      ]
    })
  for (const size of ['小号', '标准', '大号']) {
    await options.getByText(size, { exact: true }).click()
    await plain.hover()
    expect(await surface()).toEqual(['1px', 'none', 'none', 'none', 'none'])
    await page.mouse.down()
    expect(await surface()).toEqual(['1px', 'none', 'none', 'none', 'none'])
    await page.mouse.up()
  }
  await options.getByText('选中', { exact: true }).click()
  await expect(plain).toHaveAttribute('aria-pressed', 'true')
  await expect(plain).toHaveCSS('box-shadow', 'none')
  await options.getByText('禁用', { exact: true }).click()
  await expect(plain).toBeDisabled()
})
