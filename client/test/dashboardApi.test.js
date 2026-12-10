import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { baseUrl, countServers, createDashboardApi } from '../src/api/dashboardApi.js'

test('configuration and health counts preserve unknown status and real zeros', () => {
  assert.equal(baseUrl(), 'http://localhost:5000/api')
  assert.equal(baseUrl({ PROD: true }), '/api')
  assert.equal(baseUrl({ VITE_API_BASE_URL: '/custom' }), '/custom')
  assert.deepEqual(countServers([{}, { status: 'Healthy' }, { status: 'Warning' }]),
    { Total: 3, Healthy: 1, Warning: 1, Critical: 0 })
})

test('Axios reads Express envelopes, chronological samples and opaque incident cursors', async t => {
  const samples = [2, 1].map(day => ({ recordedAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
    cpuUsage: day, memoryUsage: 30, diskUsage: 50 }))
  const cursor = samples[0].recordedAt + '|value+suffix'
  const listener = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const body = { success: true, data: null }
    if (url.pathname === '/api/servers') body.data = [{ _id: 'a', serverName: 'Server A' }]
    else if (url.pathname.endsWith('/history') && url.searchParams.get('limit') === '50') body.data = samples
    else if (url.pathname === '/api/incidents' && url.searchParams.get('cursor') === cursor) {
      body.data = []
      body.nextCursor = null
    } else if (url.pathname.includes('/missing/')) res.statusCode = 404
    else if (url.pathname.includes('/bad/')) body.data = {}
    else if (url.pathname.includes('/offline/')) res.statusCode = 503
    else if (url.pathname !== '/api/servers/a/metrics/latest') res.statusCode = 400
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(body))
  })
  listener.listen(0, '127.0.0.1')
  await once(listener, 'listening')
  t.after(() => new Promise(resolve => listener.close(resolve)))
  const api = createDashboardApi('http://127.0.0.1:' + listener.address().port + '/api')
  assert.equal((await api.servers())[0]._id, 'a')
  assert.equal(await api.latest('a'), null)
  assert.deepEqual(await api.history('a'), [...samples].reverse())
  assert.deepEqual(await api.incidents(cursor), { rows: [], nextCursor: null })
  await assert.rejects(api.latest('missing'), /no longer exists/)
  await assert.rejects(api.latest('bad'), /Unexpected API response/)
  await assert.rejects(api.latest('offline'), /Unable to reach/)
})
