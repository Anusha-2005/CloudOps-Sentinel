import axios from 'axios'

export function baseUrl(env = {}) {
  return env.VITE_API_BASE_URL || (env.PROD ? '/api' : 'http://localhost:5000/api')
}

const object = value => value !== null && typeof value === 'object'
const server = row => object(row) && typeof row._id === 'string' && typeof row.serverName === 'string'
const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
const sample = row => object(row) && date(row.recordedAt) &&
  ['cpuUsage', 'memoryUsage', 'diskUsage'].every(field => Number.isFinite(row[field]) && row[field] >= 0 && row[field] <= 100)
const incident = row => object(row) && ['_id','title','resource','severity','status'].every(field => typeof row[field] === 'string') && date(row.createdAt)
const listOf = test => value => Array.isArray(value) && value.every(test)

export function countServers(rows) {
  const counts = { Total: rows.length, Healthy: 0, Warning: 0, Critical: 0 }
  for (const row of rows) if (['Healthy','Warning','Critical'].includes(row.status)) counts[row.status]++
  return counts
}

export function createDashboardApi(url = baseUrl(import.meta.env)) {
  const http = axios.create({ baseURL: url, timeout: 10000 })
  async function read(path, signal, validate, params) {
    let body
    try {
      body = (await http.get(path, { signal, params })).data
    } catch (error) {
      if (signal?.aborted) throw error
      throw new Error(error.response?.status === 404 ? 'Resource no longer exists.' : 'Unable to reach the API.', { cause: error })
    }
    if (body?.success !== true || !validate(body.data)) throw new Error('Unexpected API response.')
    return body
  }
  return {
    servers: async signal => (await read('/servers', signal, listOf(server))).data,
    latest: async (id, signal) => (await read('/servers/' + encodeURIComponent(id) + '/metrics/latest', signal, v => v === null || sample(v))).data,
    history: async (id, signal) => {
      const body = await read('/servers/' + encodeURIComponent(id) + '/metrics/history', signal, listOf(sample), { limit: 50 })
      return body.data.slice().reverse()
    },
    incidents: async (cursor, signal) => {
      const body = await read('/incidents', signal, listOf(incident), { limit: 50, cursor: cursor || undefined })
      if (body.nextCursor !== null && typeof body.nextCursor !== 'string') throw new Error('Invalid incident cursor.')
      return { rows: body.data, nextCursor: body.nextCursor }
    },
  }
}
