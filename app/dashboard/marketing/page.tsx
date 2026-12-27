import Link from 'next/link'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest, type Property } from '@/lib/dashboard-properties'

export default async function MarketingIndexPage() {
  if (!await hasDashboardSession()) redirect('/dashboard')
  const properties = await propertyRequest<Property[]>('properties?select=id,street_address,unit_number,city,state,listing_category,status,price,updated_at&archived_at=is.null&order=updated_at.desc')
  const rentals = properties.filter(property => property.listing_category === 'rental' && property.status === 'active')
  return <section className="properties-workspace">
    <div className="property-heading"><div><p className="dashboard-eyebrow">MARKETING STUDIO</p><h1>Choose properties to market</h1><p>Open one property for a full editable studio, or generate the active rentals roundup.</p></div></div>
    <section className="marketing-index-card"><h2>Available rentals roundup</h2><p>{rentals.length} active rental{rentals.length === 1 ? '' : 's'} available. The roundup places four properties on each page.</p><Link className="property-button" href="/dashboard/marketing/roundup">Open roundup preview</Link></section>
    <div className="property-list">{properties.length ? properties.map(property => <article className="property-list-row" key={property.id}><div><h2>{property.street_address}{property.unit_number ? ` ${property.unit_number}` : ''}</h2><p>{property.city}, {property.state} · {property.listing_category === 'rental' ? 'Rental' : 'Sale'} · {property.status.replaceAll('_', ' ')}</p></div><Link className="property-button" href={`/dashboard/properties/${property.id}/marketing`}>Open studio</Link></article>) : <div className="property-empty"><h2>No properties available</h2><p>Add a property before creating marketing materials.</p></div>}</div>
  </section>
}
