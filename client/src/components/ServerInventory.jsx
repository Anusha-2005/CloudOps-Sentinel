import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from './RequestState'

export function LatestReading({ id }) {
  const latest = useDashboardData('latest', id)
  if (latest.status !== 'success') return <RequestState state={latest} label="Latest reading" />
  const row = latest.data
  if (!row) return <span>No sample recorded</span>
  const historical = latest.fetchedAt - Date.parse(row.recordedAt) > 120000
  return <span className="reading"><span className="usage">
    <span>CPU <b>{row.cpuUsage}%</b></span>
    <span>Memory <b>{row.memoryUsage}%</b></span>
    <span>Disk <b>{row.diskUsage}%</b></span>
  </span>
    <small>{historical ? 'Historical sample' : 'Recorded'} · <time dateTime={row.recordedAt}>{new Date(row.recordedAt).toLocaleString()}</time></small></span>
}

export default function ServerInventory({ servers }) {
  if (!servers.length) return <p className="request-state">No registered servers.</p>
  return <div className="table-panel inventory" tabIndex={0} role="region" aria-label="Registered servers"><table aria-label="Server inventory"><thead><tr>
    {['Server','Activity','Health','Latest reading'].map(label => <th key={label}>{label}</th>)}
  </tr></thead><tbody>{servers.map(row => <tr key={row._id}><td>{row.serverName}<small>{row.hostname}</small></td>
    <td><span className={row.isActive ? 'activity enabled' : 'activity'}>{row.isActive ? 'Active' : 'Inactive'}</span></td>
    <td><span className={'badge ' + (row.status?.toLowerCase() ?? '')}>{row.status ?? 'Unspecified'}</span></td>
    <td><LatestReading id={row._id} /></td></tr>)}</tbody></table></div>
}
