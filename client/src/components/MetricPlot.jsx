import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export default function MetricPlot({ title, field, readings }) {
  return <ResponsiveContainer width="100%" height="100%">
    <LineChart data={readings} accessibilityLayer margin={{ top: 8, right: 28, bottom: 0, left: 0 }}>
      <CartesianGrid stroke="var(--line)" vertical={false} />
      <XAxis dataKey="recordedAt" axisLine={false} tickLine={false} stroke="var(--muted)" minTickGap={18}
        tickMargin={9} tickFormatter={v => new Date(v).toLocaleTimeString([], { hour12: false })} />
      <YAxis domain={[0,100]} ticks={[0,25,50,75,100]} unit="%" width={39}
        axisLine={false} tickLine={false} stroke="var(--muted)" />
      <Tooltip isAnimationActive={false} cursor={{ stroke: 'var(--muted)' }}
        contentStyle={{ background: 'var(--raised)', border: '1px solid var(--edge)', borderRadius: 5 }}
        labelFormatter={v => new Date(v).toLocaleString()} />
      <Line dataKey={field} name={title} unit="%" stroke="var(--accent)" strokeWidth={2}
        isAnimationActive={false} dot={readings.length === 1} />
    </LineChart>
    </ResponsiveContainer>
}
