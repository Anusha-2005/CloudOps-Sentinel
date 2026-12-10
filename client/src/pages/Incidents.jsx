import IncidentSection from '../components/IncidentSection'

export default function Incidents() {
  return <main>
    <div className="page-intro"><div><h2>Incident history</h2><p>Severity and lifecycle of infrastructure incidents.</p></div></div>
    <IncidentSection />
  </main>
}
