import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'

export default function Sidebar({ pages, drawer, collapsed, toggle }) {
  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)')
    function resize() { if (!media.matches && drawer.current.open) drawer.current.close() }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [drawer])
  function contents(mobile) {
    return <>
      <div className="brand"><span className="brand-mark" role="img" aria-label={collapsed && !mobile ? 'CloudOps Sentinel' : undefined} aria-hidden={mobile || !collapsed}>
        <svg width="38" height="40" viewBox="0 0 38 40" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M3 16V11L19 2L35 11V16M35 24V29L19 38L3 29V24" />
          <path d="M0 20H12L16 12L22 28L26 20H38" />
        </svg>
      </span>
        <span className="brand-text">CloudOps <small>Sentinel</small></span>
        {mobile && <button className="icon close" aria-label="Close navigation" onClick={() => drawer.current.close()}><X /></button>}
      </div>
      <nav aria-label="Main navigation"><span className="nav-label">Workspace</span>{pages.map(({ path, title, icon: Icon }) =>
        <NavLink key={path} to={path} end title={title} aria-label={title} onClick={() => { if (mobile) drawer.current.close() }}>
          <Icon size={19} /><span>{title}</span>
        </NavLink>)}</nav>
      {!mobile && <button className="collapse" onClick={toggle} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}>
        {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}<span>Collapse sidebar</span></button>}
    </>
  }
  return <><aside className="sidebar">{contents(false)}</aside>
    <dialog className="drawer" ref={drawer} aria-label="Navigation" onClick={e => { if (e.clientX > e.currentTarget.getBoundingClientRect().right) drawer.current.close() }}>{contents(true)}</dialog></>
}
