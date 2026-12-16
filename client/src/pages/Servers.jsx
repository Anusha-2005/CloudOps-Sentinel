import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from '../components/RequestState'
import ServerSummary from '../components/ServerSummary'
import ServerInventory from '../components/ServerInventory'

export default function Servers() {
  const inventory = useDashboardData('servers')
  return <main>
    <div className="page-intro"><h2>Server inventory</h2></div>
    <RequestState state={inventory} label="Server inventory" />
    <ServerSummary servers={inventory.data} />
    {inventory.data && <section><ServerInventory servers={inventory.data} /></section>}
  </main>
}
