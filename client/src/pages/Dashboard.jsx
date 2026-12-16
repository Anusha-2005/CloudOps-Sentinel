import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from '../components/RequestState'
import ServerSummary from '../components/ServerSummary'
import ResourceSection from '../components/ResourceCharts'
import IncidentSection from '../components/IncidentSection'

export default function Dashboard({ selected, setSelected }) {
  const inventory = useDashboardData('servers')
  return <main className="overview">
    <div className="page-intro">
      <h2>Infrastructure overview</h2>
      <Link to="/servers">View servers <ArrowUpRight size={15} /></Link>
    </div>
    <RequestState state={inventory} label="Server inventory" />
    <ServerSummary servers={inventory.data} />
    <ResourceSection servers={inventory.data} selected={selected} setSelected={setSelected} overview />
    <IncidentSection overview />
  </main>
}
