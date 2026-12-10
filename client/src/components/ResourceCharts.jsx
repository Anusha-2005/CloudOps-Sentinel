import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Cpu, HardDrive, MemoryStick } from 'lucide-react'
import { LatestReading } from './ServerInventory'
import MetricChart from './MetricChart'
import { useDashboardData } from '../hooks/useDashboardData'
import RequestState from './RequestState'

const metrics = [['CPU usage', Cpu, 'cpuUsage'], ['Memory usage', MemoryStick, 'memoryUsage'], ['Disk usage', HardDrive, 'diskUsage']]

function ResourceCharts({ servers, selected, setSelected }) {
  const current = servers.find(row => row._id === selected) ?? servers.find(row => row.isActive) ?? servers[0]
  const history = useDashboardData(current ? 'history' : null, current?._id)
  if (!current) return <p className="request-state">No registered servers to monitor.</p>
  return <>
    <div className="resource-controls"><label>Server <select value={current._id} onChange={e => setSelected(e.target.value)}>
      {servers.map(row => <option key={row._id} value={row._id}>{row.serverName}</option>)}</select></label>
      <LatestReading id={current._id} /></div>
    {history.status === 'success' ? <div className="charts">{metrics.map(([title, icon, field]) =>
      <MetricChart key={field} {...{ title, icon, field }} readings={history.data} />)}</div> : <RequestState state={history} label="Metric history" />}
  </>
}

export default function ResourceSection({ servers, selected, setSelected, overview }) {
  return <section><div className="section-title"><h2>Resource metrics</h2>{overview && <Link to="/monitoring">Monitoring <ArrowUpRight size={15} /></Link>}</div>
    {servers && <ResourceCharts servers={servers} selected={selected} setSelected={setSelected} />}
  </section>
}
