import { useCallback, useSyncExternalStore } from 'react'
import { createDashboardApi } from '../api/dashboardApi'
import { createResourceStore, limitRequests, loading } from '../api/resourceStore'

const api = createDashboardApi()
const limited = limitRequests(4)
const store = createResourceStore((key, signal) => {
  const [resource, param] = JSON.parse(key)
  if (resource === 'servers') return api.servers(signal)
  if (resource === 'latest') return limited(() => api.latest(param, signal), signal)
  return api[resource](param, signal)
}, { visible: () => !document.hidden })

function resume() { if (!document.hidden) store.resume() }
document.addEventListener('visibilitychange', resume)
if (import.meta.hot) import.meta.hot.dispose(() => document.removeEventListener('visibilitychange', resume))

export function useDashboardData(resource, parameter = null) {
  const key = resource ? JSON.stringify([resource, parameter]) : null
  const subscribe = useCallback(notify => key ? store.subscribe(key, notify) : () => {}, [key])
  const snapshot = useCallback(() => key ? store.snapshot(key) : loading, [key])
  const state = useSyncExternalStore(subscribe, snapshot)
  return { ...state, retry: () => store.refresh(key) }
}
