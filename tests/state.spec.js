import { test, expect } from '@playwright/test'
import { signal, computed, batch, createScope } from 'mors-ui-js/state'

test('synchronous reads, nested batches and derived values share one stable result', () => {
  const a = signal(1),
    b = signal(2)
  const sum = computed([a, b], (x, y) => x + y)
  const pair = computed([a, sum], (x, y) => [x, y])
  const seen = []
  const stop = pair.subscribe((v, prev) => seen.push([v, prev]), { immediate: true })
  batch(() => {
    a.set(3)
    batch(() => b.set(9))
    expect(pair.get()).toEqual([3, 12])
    expect(seen).toHaveLength(1)
  })
  batch(() => {
    a.set(2)
    a.set(3)
  })
  expect(seen).toEqual([
    [
      [1, 3],
      [1, 3],
    ],
    [
      [3, 12],
      [1, 3],
    ],
  ])
  stop()
  b.set(4)
  expect(seen).toHaveLength(2)
})
test('scopes cancel queued subscriptions and dispose resources once in reverse order', () => {
  const scope = createScope(),
    seen = [],
    value = signal(1)
  scope.own(() => seen.push('outer'))
  scope.own({ destroy: () => seen.push('inner') })
  value.subscribe((n) => seen.push(n), { signal: scope.signal })
  batch(() => {
    value.set(2)
    scope.destroy()
  })
  scope.destroy()
  scope.own(() => seen.push('late'))
  value.subscribe((n) => seen.push(n), { signal: scope.signal, immediate: true })
  value.set(3)
  expect(seen).toEqual(['inner', 'outer', 'late'])
})
test('nested writes drain, failures leave the next update usable', () => {
  const value = signal(0),
    log = []
  const stop = value.subscribe((v) => {
    if (v === 1) value.set(2)
    else throw Error('subscriber')
  })
  value.subscribe((v) => log.push(v))
  expect(() => value.set(1)).toThrow(AggregateError)
  stop()
  value.set(3)
  expect(log).toEqual([2, 3])
})
