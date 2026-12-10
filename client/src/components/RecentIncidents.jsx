import { Inbox } from 'lucide-react'

export default function RecentIncidents({ incidents = [] }) {
  return <div className="table-panel"><table aria-label="Recent incidents"><thead><tr>
    {['Incident','Resource','Severity','Status','Created'].map(label => <th key={label}>{label}</th>)}
  </tr></thead><tbody>{incidents.length ? incidents.map(row => <tr key={row._id}><td>{row.title}</td><td>{row.resource}</td>
    <td><span className={'badge ' + row.severity.toLowerCase()}>{row.severity}</span></td>
    <td><span className={'badge ' + row.status.toLowerCase()}>{row.status}</span></td><td>{new Date(row.createdAt).toLocaleString()}</td></tr>) :
    <tr><td colSpan="5"><div className="empty-table"><Inbox size={24} /><strong>No incidents recorded</strong>
    </div></td></tr>}</tbody></table></div>
}
