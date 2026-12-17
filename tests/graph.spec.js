import { test, expect } from '@playwright/test'

async function setup(page) {
  await page.goto('/')
  await page.evaluate(async () => {
    window.ed = await import('/src/editor/index.js')
    document.body.replaceChildren()
  })
}
test('canvas preserves world coordinates, marquee selection, group dragging and cancellation', async ({
  page,
}) => {
  await setup(page)
  await page.evaluate(() => {
    const nodes = ['a', 'b', 'c'].map((id, i) => ({
      id,
      label: id,
      x: 100 + i * 170,
      y: 86,
      width: 92,
      height: 42,
    }))
    window.historyLog = []
    window.view = ed.graphCanvas({
      nodes,
      height: 300,
      controls: true,
      minimap: true,
      edges: [{ id: 'ab', from: 'a', to: 'b' }],
      onMoveEnd: (changes) => historyLog.push(changes),
    })
    view.style.width = '620px'
    document.body.append(view)
    view.measure()
    view.setViewport({ x: 18, y: 20, zoom: 1.1 })
  })
  const board = page.locator('.morsGraphBoard')
  const rect = await board.boundingBox()
  const move = (x, y) => page.mouse.move(rect.x + x, rect.y + y, { steps: 3 })
  await move(32, 40)
  await page.mouse.down()
  await move(390, 165)
  await page.mouse.up()
  await expect(board.locator('.morsGraphNode.selected')).toHaveCount(2)
  const drag = async () => {
    await move(128, 116)
    await page.mouse.down()
    await move(161, 138)
  }
  await drag()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect(await page.evaluate(() => [view.getPosition('a'), historyLog.length])).toEqual([
    { x: 100, y: 86 },
    0,
  ])
  await drag()
  await page.mouse.up()
  expect(await page.evaluate(() => historyLog)).toEqual([
    [
      { id: 'a', x: 130, y: 106 },
      { id: 'b', x: 300, y: 106 },
    ],
  ])
  const before = await board.evaluate((v) => v.getViewport())
  await board.locator('.morsGraphMap').press('ArrowRight')
  expect(await board.evaluate((v) => v.getViewport().x)).toBeLessThan(before.x)
  await board.getByRole('button', { name: '放大' }).click()
  expect(await board.evaluate((v) => v.getViewport().zoom)).toBeGreaterThan(before.zoom)
  await board.press('f')
  expect(await board.evaluate((v) => v.getPosition('a'))).toEqual({ x: 130, y: 106 })
  await board.evaluate((v) => v.destroy())
})

test('moving one node in a 1,000 node chain writes only two incident SVG paths', async ({ page }) => {
  await setup(page)
  const result = await page.evaluate(() => {
    const nodes = Array.from({ length: 1000 }, (_, i) => ({
      id: String(i),
      label: 'Node ' + i,
      x: 100 + i * 185,
      y: 80,
    }))
    const edges = nodes.slice(1).map(({ id }, i) => ({ id, from: String(i), to: id }))
    const v = ed.graphCanvas({ nodes, edges })
    document.body.append(v)
    v.measure()
    const node = v.getNode('500')
    const observer = new MutationObserver(() => {})
    observer.observe(v, { subtree: true, attributes: true, attributeFilter: ['d'] })
    node.face.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    const writes = observer
      .takeRecords()
      .filter((m) => m.target.classList.contains('wire'))
      .map((m) => m.target.parentNode.dataset.edge)
    v.zoomBy(1.2)
    const cameraWrites = observer.takeRecords().length
    observer.disconnect()
    const position = v.getPosition('500')
    v.setGraph({ nodes, edges })
    const same = node === v.getNode('500')
    let failed = false
    try {
      v.setGraph({ nodes, edges: [{ id: 'bad', from: '0', to: 'missing' }] })
    } catch {
      failed = true
    }
    const intact = v.getEdge('500').isConnected
    v.destroy()
    return { writes, cameraWrites, position, same, failed, intact }
  })
  expect(result).toEqual({
    writes: ['500', '501'],
    cameraWrites: 0,
    position: { x: 92600, y: 82 },
    same: true,
    failed: true,
    intact: true,
  })
})

test('typed ports support keyboard wiring, drag, delete and validation without mutating input', async ({
  page,
}) => {
  await page.goto('/#shaderGraph')
  const g = page.locator('#preview .morsGraphBoard')
  const from = g.locator('[data-port=v]'),
    to = g.locator('[data-port=power]')
  await from.press('Enter')
  await g.locator('[data-port=albedo]').press('Enter')
  await expect(g.locator('[data-edge]')).toHaveCount(1)
  await to.press('Enter')
  await expect(g.locator('[data-edge]')).toHaveCount(2)
  await g.press('Delete')
  await expect(g.locator('[data-edge]')).toHaveCount(1)
  await from.dragTo(to)
  await expect(g.locator('[data-edge]')).toHaveCount(2)
  expect(await g.evaluate((v) => v.getEdges().at(-1).toPort)).toBe('power')
  const checks = await page.evaluate(async () => {
    const ed = await import('/src/editor/index.js')
    const nodes = ['a', 'b', 'c'].map((id, i) =>
      Object.freeze({ id, label: id, x: 60 + i * 160, y: 80 }),
    )
    const ab = { id: '1', from: 'a', to: 'b' }
    const invalid = (factory, nodes, edges) => {
      try {
        factory({ nodes, edges }).destroy()
        return false
      } catch (e) {
        return e instanceof RangeError
      }
    }
    const mismatched = [
      { ...nodes[0], ports: [{ id: 'out', direction: 'out', type: 'float' }] },
      { ...nodes[1], ports: [{ id: 'in', direction: 'in', type: 'vec3' }] },
    ]
    return [
      invalid(ed.blendTree, nodes, [ab, { id: '2', from: 'b', to: 'a' }]),
      invalid(
        ed.behaviorTree,
        [
          nodes[0],
          {
            ...nodes[1],
            ports: [
              { id: 'p1', direction: 'in' },
              { id: 'p2', direction: 'in' },
            ],
          },
          nodes[2],
        ],
        [ab, { id: '2', from: 'c', to: 'b', toPort: 'p2' }],
      ),
      invalid(ed.shaderGraph, mismatched, [ab]),
      invalid(ed.shaderGraph, nodes, [ab, { id: '2', from: 'c', to: 'b' }]),
    ]
  })
  expect(checks).toEqual([true, true, true, true])
})

test('studio state machine uses the shared canvas with history and a responsive viewport', async ({
  page,
}) => {
  await page.goto('/examples/studio.html#states')
  const g = page.locator('#board.morsGraphBoard')
  const a = g.locator('[data-node="1"] [data-port=out]')
  const b = g.locator('[data-node="3"] [data-port=in]')
  await a.dragTo(b)
  await expect(page.locator('#wireCount')).toHaveText('5 LINKS')
  await expect(g.locator('[data-edge="4"]')).toHaveClass(/selected/)
  await page.locator('#mUndo').click()
  await expect(page.locator('#wireCount')).toHaveText('4 LINKS')
  await page.locator('#mRedo').click()
  await expect(page.locator('#wireCount')).toHaveText('5 LINKS')
  await g.press('Delete')
  await expect(page.locator('#wireCount')).toHaveText('4 LINKS')
  await a.click()
  await page.keyboard.press('Escape')
  expect(await g.evaluate((v) => v.isConnecting())).toBe(false)
  await page.setViewportSize({ width: 375, height: 812 })
  await expect.poll(() => g.evaluate((v) => v.getViewport().zoom)).toBeLessThan(1)
  await page.setViewportSize({ width: 1280, height: 812 })
  await expect.poll(() => g.evaluate((v) => v.getViewport().zoom)).toBe(1)
})

test('studio inspector accepts aliases and timeline gestures restore or commit exactly once', async ({
  page,
}) => {
  await page.goto('/examples/studio.html#editor')
  const form = page.locator('#properties .morsInspector')
  await page.locator('#propertyQuery').fill('modulate')
  await expect(form.locator('.morsProperty:visible')).toHaveCount(1)
  await expect(form.locator('[data-key=opacity]')).toBeVisible()
  await page.goto('/examples/studio.html#animation')
  const key = page.locator('#lanes .morsKeyframe').nth(1)
  const before = await key.getAttribute('aria-label')
  const box = await key.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + 45, box.y + box.height / 2, { steps: 4 })
  await expect(key).not.toHaveAttribute('aria-label', before)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(key).toHaveAttribute('aria-label', before)
  await key.press('ArrowRight')
  await expect(key).not.toHaveAttribute('aria-label', before)
  await page.locator('#mUndo').click()
  await expect(key).toHaveAttribute('aria-label', before)
})

test('custom controls keep their events and read-only graphs allow inspection only', async ({
  page,
}) => {
  await setup(page)
  await page.evaluate(() => {
    const nodes = [{ id: 'a', label: 'Gain', x: 120, y: 80 }]
    const inline = ed.graphCanvas({
      nodes,
      renderNode() {
        const face = document.createElement('div')
        const field = document.createElement('input')
        field.type = 'number'
        field.value = '12'
        field.style.width = '70px'
        face.append(field)
        return face
      },
    })
    const locked = ed.graphCanvas({
      nodes,
      readOnly: true,
      onConnect: () => {
        throw new Error('read-only')
      },
    })
    document.body.append(inline, locked)
  })
  const input = page.locator('.morsGraphNode input')
  await input.press('ArrowUp')
  await expect(input).toHaveValue('13')
  const boards = page.locator('.morsGraphBoard')
  expect(await boards.first().evaluate((g) => g.getPosition('a').y)).toBe(80)
  const locked = boards.nth(1)
  await expect(locked.locator('[data-port=in]')).toBeDisabled()
  await locked.locator('.morsGraphFace').press('ArrowLeft')
  expect(await locked.evaluate((g) => g.getPosition('a').x)).toBe(120)
  await locked.locator('.morsGraphFace').click()
  expect(await locked.evaluate((g) => g.getSelection())).toEqual(['a'])
})

test('normalized state positions survive resizing and a rejected model update', async ({ page }) => {
  await setup(page)
  expect(
    await page.evaluate(() => {
      const nodes = [{ id: 'run', label: 'Run', x: 0.5, y: 0.5 }]
      const g = ed.stateGraph({ nodes })
      document.body.append(g)
      g.style.width = '500px'
      g.measure()
      let invalid = false
      try {
        g.setData({ nodes, edges: [['run', 'absent']] })
      } catch {
        invalid = true
      }
      g.style.width = '600px'
      g.measure()
      const out = [
        invalid,
        g.getValue(),
        g.getStatePosition('run'),
        g.getPosition('run').x,
        g.getViewport().width / 2,
      ]
      g.destroy()
      return out
    }),
  ).toEqual([true, 'run', { x: 0.5, y: 0.5 }, 299, 299])
})
