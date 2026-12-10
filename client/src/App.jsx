import { lazy, Suspense, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Activity, LayoutDashboard, Server, TriangleAlert } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import './App.css'

const Overview = lazy(() => import('./pages/Dashboard'))
const Servers = lazy(() => import('./pages/Servers'))
const Monitoring = lazy(() => import('./pages/Monitoring'))
const Incidents = lazy(() => import('./pages/Incidents'))

const pages = [
  { path: '/', title: 'Overview', icon: LayoutDashboard },
  { path: '/servers', title: 'Servers', icon: Server },
  { path: '/monitoring', title: 'Monitoring', icon: Activity },
  { path: '/incidents', title: 'Incidents', icon: TriangleAlert },
]

function Workspace() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [selected, setSelected] = useState('')
  const drawer = useRef(null)
  const current = pages.find(page => page.path === pathname.replace(/\/$/, '') || (page.path === '/' && pathname === '/'))
  return <div className={'workspace' + (collapsed ? ' compact' : '')}>
    <Sidebar pages={pages} drawer={drawer} collapsed={collapsed} toggle={() => setCollapsed(!collapsed)} />
    <div className="content">
      <Header key={pathname} title={current?.title ?? 'Overview'} pages={pages} openMenu={() => drawer.current.showModal()} />
      <Suspense fallback={<main role="status">Loading page…</main>}>
        <Routes>
          <Route path="/" element={<Overview selected={selected} setSelected={setSelected} />} />
          <Route path="/servers" element={<Servers />} />
          <Route path="/monitoring" element={<Monitoring selected={selected} setSelected={setSelected} />} />
          <Route path="/incidents" element={<Incidents />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  </div>
}

export default function App() {
  return <BrowserRouter><Workspace /></BrowserRouter>
}
