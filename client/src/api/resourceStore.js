export const loading = Object.freeze({ status: 'loading' })

export function createResourceStore(load, { ttl = 60000, now = Date.now, visible = () => true } = {}) {
  const entries = new Map()
  function publish(entry, snapshot) {
    entry.snapshot = snapshot
    for (const notify of entry.listeners) notify()
  }
  function refresh(key) {
    const entry = entries.get(key)
    if (!entry || !entry.listeners.size || entry.controller || !visible()) return
    const controller = new AbortController()
    entry.controller = controller
    clearTimeout(entry.timer)
    publish(entry, loading)
    Promise.resolve().then(() => load(key, controller.signal)).then(data => {
      if (!controller.signal.aborted) publish(entry, { status: 'success', data, fetchedAt: now() })
    }).catch(error => {
      if (!controller.signal.aborted) publish(entry, { status: 'error', message: error.message })
    }).finally(() => {
      if (controller.signal.aborted) return
      entry.controller = null
      if (entry.listeners.size && entry.snapshot.status === 'success') entry.timer = setTimeout(() => refresh(key), ttl)
    })
  }
  function ensureFresh(key, entry) {
    clearTimeout(entry.timer)
    const remaining = entry.snapshot.status === 'success' ? entry.snapshot.fetchedAt + ttl - now() : 0
    if (remaining > 0) entry.timer = setTimeout(() => refresh(key), remaining)
    else if (entry.snapshot.status !== 'error') refresh(key)
  }
  function subscribe(key, notify) {
    const entry = entries.get(key) ?? { snapshot: loading, listeners: new Set() }
    entries.set(key, entry)
    entry.listeners.add(notify)
    clearTimeout(entry.release)
    ensureFresh(key, entry)
    return () => {
      entry.listeners.delete(notify)
      if (entry.listeners.size) return
      clearTimeout(entry.timer)
      entry.release = setTimeout(() => {
        entry.controller?.abort()
        entry.controller = null
        if (entry.snapshot.status !== 'success') entries.delete(key)
        else entry.timer = setTimeout(() => entries.delete(key), Math.max(0, entry.snapshot.fetchedAt + ttl - now()))
      }, 0)
    }
  }
  return {
    subscribe, refresh,
    snapshot: key => entries.get(key)?.snapshot ?? loading,
    resume() { for (const [key, entry] of entries) if (entry.listeners.size) ensureFresh(key, entry) },
  }
}

export function limitRequests(max) {
  let active = 0
  const queue = []
  function drain() {
    while (active < max && queue.length) {
      const { run, signal, resolve, reject } = queue.shift()
      if (signal.aborted) { reject(signal.reason); continue }
      active++
      Promise.resolve().then(run).then(resolve, reject).finally(() => { active--; drain() })
    }
  }
  return (run, signal) => new Promise((resolve, reject) => { queue.push({ run, signal, resolve, reject }); drain() })
}
