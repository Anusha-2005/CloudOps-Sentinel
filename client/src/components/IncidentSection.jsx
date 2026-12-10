import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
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
    {!overview && <div className="page-actions">{cursor && <button onClick={() => setCursor(null)}>First page</button>}
      {page.data?.nextCursor && <button onClick={() => setCursor(page.data.nextCursor)}>Next page</button>}</div>}
  </>
}

export default function IncidentSection({ overview = false }) {
  const incidents = useDashboardData('incidents')
  return <section><div className="section-title"><h2>Recent incidents</h2>{overview && <Link to="/incidents">View incidents <ArrowUpRight size={15} /></Link>}</div>
    {incidents.data ? <IncidentPages key={incidents.fetchedAt} first={incidents} overview={overview} /> :
      <RequestState state={incidents} label="Incidents" />}
  </section>
}
