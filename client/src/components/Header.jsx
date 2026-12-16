import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Menu, Search, User } from 'lucide-react'

export default function Header({ title, pages, openMenu }) {
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const navigate = useNavigate()
  const matches = pages.filter(page => page.title.toLowerCase().includes(query.trim().toLowerCase()))
  function dismiss() { setSearchOpen(false); setQuery('') }
  return <header>
    <button className="icon menu" aria-label="Open navigation" onClick={openMenu}><Menu /></button>
    <h1><span className="header-context">Infrastructure</span>{title}</h1>
    <form role="search" className="search" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setSearchOpen(false) }}
      onKeyDown={e => { if (e.key === 'Escape') dismiss() }}
      onSubmit={e => { e.preventDefault(); if (matches[0]) { navigate(matches[0].path); dismiss() } }}>
      <Search size={16} /><input aria-label="Search pages" placeholder="Search pages…" value={query} onFocus={() => setSearchOpen(true)}
        onChange={e => { setQuery(e.target.value); setSearchOpen(true) }} />
      {searchOpen && <div className="popover results">{matches.length ? matches.map(page =>
        <Link key={page.path} to={page.path} onClick={dismiss}><page.icon size={15} />{page.title}</Link>) : <p role="status">No matching pages</p>}</div>}
    </form>
    <div className="notifications"><button className="icon" aria-label="Notifications" popoverTarget="alerts"><Bell size={19} /></button>
      <div popover="auto" id="alerts" className="popover"><strong>Notifications</strong><p>Notifications are not connected.</p></div></div>
    <span className="avatar" role="img" aria-label="Profile"><User size={18} /></span>
  </header>
}
