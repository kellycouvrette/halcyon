import { notFound } from 'next/navigation'
import { PropertyForm } from '../property-form'
import { propertyPath, propertyRequest, type Property } from '@/lib/dashboard-properties'
import { PhotoPanel } from '../photo-panel'

export default async function PropertyDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string; photoError?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  let property: Property | undefined
  let details: { nickname: string | null; internal_notes: string | null } | undefined
  let photos: { id:string; storage_path:string; original_filename:string; alt_text:string; usage_notes:string|null; is_cover:boolean; sort_order:number }[] = []
  try {
    const rows = await propertyRequest<Property[]>(propertyPath(id))
    property = rows[0]
    if (property) {
      const privateRows = await propertyRequest<{ nickname: string | null; internal_notes: string | null }[]>(`property_private_details?property_id=eq.${id}&select=nickname,internal_notes`)
      details = privateRows[0]
      photos = await propertyRequest(`property_photos?property_id=eq.${id}&select=id,storage_path,original_filename,alt_text,usage_notes,is_cover,sort_order&order=sort_order.asc`)
    }
  } catch {
    return <section className="properties-workspace"><h1>Property unavailable</h1><p className="property-message property-error" role="alert">Property details could not be loaded. Please try again.</p></section>
  }
  if (!property) notFound()
  return <section className="properties-workspace"><div className="property-heading"><div><p className="dashboard-eyebrow">PROPERTY DETAILS</p><h1>{property.display_address || property.street_address}</h1><p>{property.city}, {property.state} {property.zip_code}</p></div></div><PropertyForm property={property} nickname={details?.nickname} internalNotes={details?.internal_notes} error={query.error} photoError={query.photoError} saved={query.saved === '1'} /><PhotoPanel propertyId={id} photos={photos} /></section>
}
