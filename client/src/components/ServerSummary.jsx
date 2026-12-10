import { CircleAlert, CircleCheck, Server, TriangleAlert } from 'lucide-react'
import StatCard from './StatCard'
import { countServers } from '../api/dashboardApi'

const stats = [['Total Servers', Server, 'violet'], ['Healthy Servers', CircleCheck, 'healthy'],
  ['Warning Servers', TriangleAlert, 'warning'], ['Critical Servers', CircleAlert, 'critical']]

export default function ServerSummary({ servers }) {
  const counts = servers && countServers(servers)
  return <section aria-label="Server health" className="stats">{stats.map(([title, icon, tone]) =>
    <StatCard key={title} {...{ title, icon, tone }} value={counts?.[title.split(' ')[0]]} />)}</section>
}
