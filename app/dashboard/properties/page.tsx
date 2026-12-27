import Link from 'next/link'
import { propertyRequest, type Property } from '@/lib/dashboard-properties'

export default async function PropertiesPage({ searchParams }: { searchParams: Promise<{ archived?: string; view?: string }> }) {
  const params = await searchParams
  const archived = params.view === 'archived'
  let properties: Property[] = []
  let error = false
  try {
    properties = await propertyRequest<Property[]>(`properties?select=id,street_address,unit_number,city,state,zip_code,display_address,listing_category,status,price,updated_at,archived_at&archived_at=${archived ? 'not.is.null' : 'is.null'}&order=updated_at.desc`)
  } catch { error = true }
  return <section className="properties-workspace">
    <div className="property-heading"><div><p className="dashboard-eyebrow">HALCYON REAL ESTATE</p><h1>Properties</h1><p>Manage property details and listing status.</p></div><Link className="property-button" href="/dashboard/properties/new">Add property</Link></div>
    {params.archived && <p className="property-message" role="status">Property archived.</p>}
    <nav className="property-tabs" aria-label="Property views"><Link href="/dashboard/properties" aria-current={!archived ? 'page' : undefined}>Current</Link><Link href="/dashboard/properties?view=archived" aria-current={archived ? 'page' : undefined}>Archived</Link></nav>
    {error ? <p className="property-message property-error" role="alert">Properties could not be loaded. Please try again.</p> : properties.length === 0 ? <div className="property-empty"><h2>{archived ? 'No archived properties' : 'No properties yet'}</h2><p>{archived ? 'Archived properties will appear here.' : 'Add a property to start your workspace.'}</p></div> : <div className="property-list">{properties.map(property => <article key={property.id} className="property-list-row"><div><h2><Link href={`/dashboard/properties/${property.id}`}>{property.display_address || `${property.street_address}${property.unit_number ? `, ${property.unit_number}` : ''}, ${property.city}`}</Link></h2><p>{property.city}, {property.state} {property.zip_code}</p></div><div><span className="property-tag">{property.listing_category === 'sale' ? 'Sale' : 'Rental'}</span><span className="property-tag">{property.status.replaceAll('_', ' ')}</span>{property.price != null && <strong>${Number(property.price).toLocaleString('en-US')}</strong>}</div></article>)}</div>}
  </section>
}
