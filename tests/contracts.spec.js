import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    window.ui = await import('/src/index.js')
    document.body.replaceChildren()
  })
})

test('single selections clear missing values silently and never commit a stale menu item', async ({
  page,
}) => {
  const result = await page.evaluate(() => {
    const events = [],
      options = [
        { label: 'First', value: 0 },
        { label: 'Next', value: 2 },
      ]
    const opt = {
      options,
      value: 0,
      onChange: (v) => events.push(['change', v]),
      onCommit: (v) => events.push(['commit', v]),
    }
    const fields = [ui.segment(opt), ui.radioGroup(opt), ui.combobox(opt), ui.choiceMenu(opt)]
    document.body.append(...fields)
    const values = () => fields.map((f) => f.getValue())
    const initial = values()
    for (const f of fields) f.setValue(8)
    const cleared = values()
    for (const f of fields) f.setValue(0)
    const menu = fields.at(-1)
    menu.click()
    const stale = document.querySelector('[role=menuitem]')
    menu.setOptions(options.slice(1))
    stale.click()
    const after = [menu.getValue(), menu.textContent, menu.getAttribute('aria-expanded'), events.length]
    menu.click()
    document.querySelector('[role=menuitem]').click()
    return { initial, cleared, after, events }
  })
  expect(result.initial).toEqual([0, 0, 0, 0])
  expect(result.cleared).toEqual([undefined, undefined, undefined, undefined])
  expect(result.after).toEqual([undefined, '选择', 'false', 0])
  expect(result.events).toEqual([
    ['change', 2],
    ['commit', 2],
  ])
})

test('menus and resource pickers close synchronously and cannot reopen after disposal', async ({
  page,
}) => {
  const result = await page.evaluate(() => {
    const owners = [
      ui.menuButton({ items: [{ label: 'One' }] }),
      ui.choiceMenu({ options: [{ label: 'Two', value: 2 }] }),
      ui.editor.resourceField({ items: [{ label: 'Oak', id: 'tree', path: 'oak' }] }),
    ]
    const log = []
    for (const b of owners) {
      document.body.append(b)
      b.click()
      log.push(b.getAttribute('aria-expanded'))
      b.cancelEdit()
      log.push(document.querySelectorAll('.morsFloat').length)
      b.click()
      b.remove()
      b.destroy()
      b.destroy()
      document.body.append(b)
      b.click()
      log.push(b.getAttribute('aria-expanded'), document.querySelectorAll('.morsFloat').length)
    }
    return log
  })
  expect(result).toEqual(Array(3).fill(['true', 0, 'false', 0]).flat())
})

test('browse failures belong to the initiating value and a failed browse is retryable', async ({
  page,
}) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const result = await page.evaluate(async () => {
    const log = [],
      pending = []
    let next
    const control = ui.editor.filePathInput({
      value: 'A',
      onBrowse: () => next(),
      onError: (e) => log.push(e.message),
      onChange: (v) => log.push('preview ' + v),
      onCommit: (v) => log.push('commit ' + v),
    })
    document.body.append(control)
    const run = async (action) => {
      next = action
      control.querySelector('button').click()
      await Promise.resolve()
    }
    await run(() => {
      throw Error('sync')
    })
    await run(() => Promise.reject(Error('async')))
    await run(() => Promise.reject(new DOMException('cancel', 'AbortError')))
    await run(() => undefined)
    const before = control.getValue()
    const wait = () => new Promise((resolve, reject) => pending.push({ resolve, reject }))
    await run(wait)
    control.setValue('B')
    pending.shift().reject(Error('changed'))
    await run(wait)
    await run(() => Promise.resolve('C'))
    pending.shift().reject(Error('late'))
    await run(wait)
    control.destroy()
    pending.shift().reject(Error('disposed'))
    await Promise.resolve()
    return [before, control.getValue(), log]
  })
  expect(result).toEqual(['A', 'C', ['sync', 'async', 'preview C', 'commit C']])
  expect(errors).toEqual([])
})

test('numeric progress and waiting share one state, including the legacy update helper', async ({
  page,
}) => {
  for (const shape of ['linear', 'circle']) {
    const states = await page.evaluate((shape) => {
      const bar = ui.progress({ shape, value: 26, indeterminate: true })
      const read = () => [
        bar.getValue(),
        bar.getAttribute('aria-valuenow'),
        bar.getAttribute('aria-busy'),
        bar.querySelector('output').textContent,
        bar.classList.contains('morsPending'),
      ]
      const data = [read()]
      bar.setIndeterminate(false)
      data.push(read())
      bar.setIndeterminate(true)
      ui.paintProgress(bar, 61.6)
      data.push(read())
      bar.setIndeterminate(true)
      bar.setIndeterminate(true)
      bar.setIndeterminate(false)
      data.push(read())
      bar.setValue(130)
      data.push(read())
      return data
    }, shape)
    expect(states).toEqual([
      [undefined, null, 'true', '', true],
      [26, '26', null, '26%', false],
      [62, '62', null, '62%', false],
      [62, '62', null, '62%', false],
      [100, '100', null, '100%', false],
    ])
  }
})

for (const motion of ['reduce', 'no-preference']) {
  test(
    'motion ' + motion + ' keeps focus and keyboard interaction during surface transitions',
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: motion })
      await page.evaluate(() => {
        const button = ui.menuButton({ label: 'Actions', items: [{ label: 'New' }, { label: 'Save' }] })
        const bar = ui.progress({ indeterminate: true, label: 'Loading' })
        const layout = ui.editor.dockLayout({
          panes: [
            { id: 'a', label: 'Tools', content: button },
            { id: 'b', label: 'Progress', content: bar },
          ],
        })
        document.body.append(layout)
      })
      const tab = page.getByRole('tab', { name: 'Tools' })
      await page.getByRole('button', { name: 'Actions' }).press('ArrowDown')
      const enabled = motion === 'no-preference'
      await expect(page.getByRole('menu')).toHaveCSS(
        'animation-name',
        enabled ? 'morsSurfaceIn' : 'none',
      )
      await page.keyboard.press('ArrowDown')
      await expect(page.getByRole('menuitem', { name: 'Save' })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('button', { name: 'Actions' })).toBeFocused()
      await tab.press('ArrowRight')
      await expect(page.locator('.morsMeter i')).toHaveCSS(
        'animation-name',
        enabled ? 'morsBusy' : 'none',
      )
      await page.locator('.morsDock').evaluate((el) => el.floatPane('b'))
      await expect(page.getByRole('progressbar')).toBeVisible()
    },
  )
}
