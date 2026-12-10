import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export default function MetricPlot({ title, field, readings }) {
  return <ResponsiveContainer width="100%" height="100%">
      <LineChart data={readings}><CartesianGrid stroke="#303647" strokeDasharray="3 4" />
        <XAxis dataKey="recordedAt" tickFormatter={v => new Date(v).toLocaleTimeString()} />
        <YAxis domain={[0,100]} unit="%" /><Tooltip labelFormatter={v => new Date(v).toLocaleString()} />
        <Line dataKey={field} name={title} unit="%" stroke="#b29aff" dot={readings.length === 1} /></LineChart>
    </ResponsiveContainer>
}
