import { Link } from 'react-router-dom'
import { ArrowUpRight, ChevronFirst, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from './RequestState'
import RecentIncidents from './RecentIncidents'

function IncidentPages({ first, overview }) {
  const [cursor, setCursor] = useState(null)
  const next = useDashboardData(cursor ? 'incidents' : null, cursor)
  const page = cursor ? next : first
  return <>
    {page.status === 'success' ? <RecentIncidents incidents={overview ? page.data.rows.slice(0, 5) : page.data.rows} /> :
      <RequestState state={page} label="Incidents" />}
    {!overview && <div className="page-actions">
      {page.data && <span role="status">{page.data.rows.length} {page.data.rows.length === 1 ? 'incident' : 'incidents'} on this page</span>}
      {cursor && <button onClick={() => setCursor(null)}><ChevronFirst size={16} />First page</button>}
      {page.data?.nextCursor && <button onClick={() => setCursor(page.data.nextCursor)}>Next page<ChevronRight size={16} /></button>}
    </div>}
  </>
}

export default function IncidentSection({ overview = false }) {
  const incidents = useDashboardData('incidents')
  return <section>{overview && <div className="section-title"><h2>Recent incidents</h2><Link to="/incidents">View incidents <ArrowUpRight size={15} /></Link></div>}
    {incidents.data ? <IncidentPages key={incidents.fetchedAt} first={incidents} overview={overview} /> :
      <RequestState state={incidents} label="Incidents" />}
  </section>
}
