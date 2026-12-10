import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from '../components/RequestState'
import ServerSummary from '../components/ServerSummary'
import ResourceSection from '../components/ResourceCharts'
import IncidentSection from '../components/IncidentSection'

export default function Dashboard({ selected, setSelected }) {
  const inventory = useDashboardData('servers')
  return <main>
    <div className="page-intro"><div><h2>Infrastructure overview</h2><p>Server health, resource usage and recent incidents.</p></div></div>
    <RequestState state={inventory} label="Server inventory" />
    <ServerSummary servers={inventory.data} />
    <ResourceSection servers={inventory.data} selected={selected} setSelected={setSelected} overview />
    <IncidentSection overview />
  </main>
}
