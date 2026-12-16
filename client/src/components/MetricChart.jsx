import { lazy, Suspense } from 'react'

const MetricPlot = lazy(() => import('./MetricPlot'))

export default function MetricChart({ title, icon: Icon, field, readings = [], showRange }) {
  const values = showRange ? readings.map(row => row[field]) : []
  return <article className="metric"><h3><Icon size={17} />{title}</h3>
    <div className="plot">{readings.length ? <Suspense fallback={<span role="status">Loading chart…</span>}>
      <MetricPlot title={title} field={field} readings={readings} />
    </Suspense> : <div className="empty-plot"><div className="scale" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
      <div className="grid-paper"><span>Awaiting readings</span></div></div>}</div>
    {values.length > 0 && <div className="metric-range">
      <span>Min <b>{Math.min(...values)}%</b></span>
      <span>Max <b>{Math.max(...values)}%</b></span>
    </div>}
  </article>
}
