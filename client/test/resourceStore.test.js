import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as settle } from 'node:timers/promises'
import { createResourceStore, limitRequests } from '../src/api/resourceStore.js'

test('shared requests survive remount, expire on resume and retry in isolation', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let time = 0
  let visible = true
  let fail = false
  const calls = []
  const store = createResourceStore(async key => {
    calls.push(key)
    if (key === 'a' && fail) throw new Error('offline')
    return key
  }, { ttl: 100, now: () => time, visible: () => visible })
  const stop = store.subscribe('a', () => {})
  stop()
  const release = store.subscribe('a', () => {})
  const other = store.subscribe('b', () => {})
  await settle()
  assert.deepEqual(calls, ['a', 'b'])
  time = 100
  visible = false
  t.mock.timers.tick(100)
  assert.equal(calls.length, 2)
  visible = true
  fail = true
  store.resume()
  await settle()
  assert.equal(store.snapshot('a').status, 'error')
  assert.equal(store.snapshot('a').data, undefined)
  assert.equal(store.snapshot('b').data, 'b')
  fail = false
  store.refresh('a')
  await settle()
  assert.deepEqual(calls, ['a','b','a','b','a'])
  release()
  other()
  t.mock.timers.tick(0)
})

test('unmount aborts and a late response cannot overwrite a new subscription', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = []
  const store = createResourceStore((key, signal) => new Promise(resolve => pending.push({ key, signal, resolve })))
  const stop = store.subscribe('first', () => {})
  await settle()
  stop()
  t.mock.timers.tick(0)
  assert.equal(pending[0].signal.aborted, true)
  const release = store.subscribe('second', () => {})
  await settle()
  pending[1].resolve('new')
  pending[0].resolve('old')
  await settle()
  assert.equal(store.snapshot('first').data, undefined)
  assert.equal(store.snapshot('second').data, 'new')
  release()
  t.mock.timers.tick(0)
})

test('latest requests use at most four slots and skip cancelled queued reads', async () => {
  const run = limitRequests(4)
  const controllers = Array.from({ length: 6 }, () => new AbortController())
  const resolvers = []
  const tasks = controllers.map(controller => run(() => new Promise(resolve => resolvers.push(resolve)), controller.signal))
  const done = Promise.allSettled(tasks)
  await settle()
  assert.equal(resolvers.length, 4)
  controllers[4].abort()
  resolvers[0]()
  await settle()
  assert.equal(resolvers.length, 5)
  resolvers.forEach(resolve => resolve())
  assert.equal((await done)[4].status, 'rejected')
})
