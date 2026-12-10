import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import { Cloud, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'

export default function Sidebar({ pages, drawer, collapsed, toggle }) {
  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)')
    function resize() { if (!media.matches && drawer.current.open) drawer.current.close() }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [drawer])
  function contents(mobile) {
    return <>
      <div className="brand" aria-label="CloudOps Sentinel"><span className="brand-mark"><Cloud /></span>
        <span className="brand-text">CloudOps <small>Sentinel</small></span>
        {mobile && <button className="icon close" aria-label="Close navigation" onClick={() => drawer.current.close()}><X /></button>}
      </div>
      <nav aria-label="Main navigation">{pages.map(({ path, title, icon: Icon }) =>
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
