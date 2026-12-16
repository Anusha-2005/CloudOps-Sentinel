import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from '../components/RequestState'
import ResourceSection from '../components/ResourceCharts'

export default function Monitoring({ selected, setSelected }) {
  const inventory = useDashboardData('servers')
  return <main className="monitoring">
    <div className="page-intro"><h2>Resource monitoring</h2></div>
    <RequestState state={inventory} label="Server inventory" />
    <ResourceSection servers={inventory.data} selected={selected} setSelected={setSelected} />
  </main>
}
