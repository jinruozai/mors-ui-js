// State is synchronous. A batch coalesces observers, never the writes or reads.
const pending = new Set()
let depth = 0
function flush() {
  if (depth) return
  depth++
  const errors = []
  try {
    let passes = 0
    while (pending.size) {
      if (++passes > 100) throw new Error('Reactive feedback loop')
      const jobs = [...pending]
      pending.clear()
      for (const run of jobs) {
        try {
          run()
        } catch (error) {
          errors.push(error)
        }
      }
    }
  } finally {
    pending.clear()
    depth--
  }
  if (errors.length) throw new AggregateError(errors, 'Signal subscriptions failed')
}

export function batch(write) {
  depth++
  try {
    return write()
  } finally {
    depth--
    flush()
  }
}

function readable(get, listen) {
  function subscribe(callback, { signal, immediate = false } = {}) {
    if (signal?.aborted) return () => {}
    let previous = get()
    let active = true
    function notify() {
      if (!active) return
      const next = get()
      if (Object.is(previous, next)) return
      const old = previous
      previous = next
      callback(next, old)
    }
    const stop = listen(notify)
    function unsubscribe() {
      if (!active) return
      active = false
      pending.delete(notify)
      signal?.removeEventListener('abort', unsubscribe)
      stop()
    }
    signal?.addEventListener('abort', unsubscribe, { once: true })
    if (immediate) {
      try {
        callback(previous, previous)
      } catch (error) {
        unsubscribe()
        throw error
      }
    }
    return unsubscribe
  }
  return { get, subscribe }
}

export function signal(value) {
  const observers = new Set()
  const source = readable(
    () => value,
    (run) => {
      observers.add(run)
      return () => observers.delete(run)
    },
  )
  function set(next) {
    if (Object.is(next, value)) return
    value = next
    if (!observers.size) return
    for (const run of observers) pending.add(run)
    flush()
  }
  return { ...source, set }
}

// Explicit dependencies keep reads current even before the outer batch flushes.
export function computed(sources, project) {
  const inputs = [...sources]
  let last, value
  function get() {
    const values = inputs.map((input) => input.get())
    if (!last || values.some((v, i) => !Object.is(v, last[i]))) {
      value = project(...values)
      last = values
    }
    return value
  }
  return readable(get, (run) => {
    const stops = []
    try {
      for (const input of inputs) stops.push(input.subscribe(run))
    } catch (error) {
      stops.forEach((stop) => stop())
      throw error
    }
    return () => stops.forEach((stop) => stop())
  })
}

// Own only resources the caller registers. DOM reparenting is not disposal.
export function createScope() {
  const controller = new AbortController()
  const cleanups = []
  function own(resource) {
    const release = typeof resource === 'function' ? resource : () => resource.destroy()
    if (controller.signal.aborted) release()
    else cleanups.push(release)
    return resource
  }
  function destroy() {
    if (controller.signal.aborted) return
    controller.abort()
    const errors = []
    while (cleanups.length) {
      try {
        cleanups.pop()()
      } catch (error) {
        errors.push(error)
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Scope cleanup failed')
  }
  return { signal: controller.signal, own, destroy }
}
