export default function StatCard({ title, icon: Icon, tone, value }) {
  return <article className={'stat ' + tone}><div className="stat-label"><span className="icon-tile"><Icon size={17} /></span><h3>{title}</h3></div>
    <div className="stat-value" aria-label={value == null ? 'Count unavailable' : undefined}>{value ?? '—'}</div></article>
}
