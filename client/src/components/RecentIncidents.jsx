import { Inbox } from 'lucide-react'

export default function RecentIncidents({ incidents = [] }) {
  return <div className="table-panel incidents" tabIndex={0} role="region" aria-label="Incident records"><table aria-label="Recent incidents"><thead><tr>
    {['Incident','Resource','Severity','Status','Created'].map(label => <th key={label}>{label}</th>)}
  </tr></thead><tbody>{incidents.length ? incidents.map(row => <tr key={row._id}><td>{row.title}</td><td>{row.resource}</td>
    <td><span className={'badge ' + row.severity.toLowerCase()}>{row.severity}</span></td>
    <td><span className={'incident-status ' + row.status.toLowerCase()}>{row.status}</span></td>
    <td><time dateTime={row.createdAt}>{new Date(row.createdAt).toLocaleDateString()}
      <small>{new Date(row.createdAt).toLocaleTimeString()}</small></time></td></tr>) :
    <tr><td colSpan="5"><div className="empty-table"><Inbox size={24} /><strong>No incidents recorded</strong>
    </div></td></tr>}</tbody></table></div>
}
