import Link from 'next/link'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest, type Property } from '@/lib/dashboard-properties'
import { RoundupPreview } from './roundup-preview'

export default async function RentalRoundupPage() {
  if (!await hasDashboardSession()) redirect('/dashboard')
  const rentals = await propertyRequest<Property[]>('properties?select=id&listing_category=eq.rental&status=eq.active&archived_at=is.null')
  return <section className="properties-workspace">
    <div className="property-heading"><div><p className="dashboard-eyebrow">MARKETING STUDIO</p><h1>Weekly rental roundup</h1><p>Generate a branded available-rentals sheet with up to four properties per page.</p></div><Link href="/dashboard/marketing" className="property-secondary-link">Back to Marketing Studio</Link></div>
    <div className="marketing-index-card"><h2>{rentals.length} active rental{rentals.length === 1 ? '' : 's'}</h2><p>Every active rental is included automatically. Listings continue onto additional pages after the fourth property.</p></div>
    <RoundupPreview rentalCount={rentals.length}/>
  </section>
}
