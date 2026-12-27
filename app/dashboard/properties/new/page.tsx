import { PropertyForm } from '../property-form'

export default async function NewPropertyPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams
  return <section className="properties-workspace"><div className="property-heading"><div><p className="dashboard-eyebrow">PROPERTIES</p><h1>Add property</h1><p>Start with the address and save as a draft. Other details can be added later.</p></div></div><PropertyForm error={params.error} /></section>
}
