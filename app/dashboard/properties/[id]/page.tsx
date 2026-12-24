import { notFound } from 'next/navigation'
import { PropertyForm } from '../property-form'
import { propertyPath, propertyRequest, type Property } from '@/lib/dashboard-properties'
import { createPrivateStorageSignedUrl } from '@/lib/supabase-server'
import { formatPacificDateTime } from '@/lib/pacific-time'
import { createPropertyEvent, deletePropertyEvent } from '../event-actions'
import { OutputPanel } from '../output-panel'

type PropertyPhoto = {
  id: string
  storage_path: string
  original_filename: string
  alt_text: string
  usage_notes: string | null
  is_cover: boolean
  sort_order: number
}

type PropertyStatusChange = {
  id: string
  from_status: string | null
  to_status: string
  changed_at: string
}

type PropertyEvent = {
  id: string
  event_type: 'open_house' | 'other'
  title: string
  starts_at: string
  ends_at: string | null
  notes: string | null
}

function displayStatus(status: string | null) {
  return status ? status.replaceAll('_', ' ') : 'First recorded status'
}

export default async function PropertyDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string; photoError?: string; eventError?: string; eventSaved?: string; outputError?: string; outputSaved?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  let property: Property | undefined
  let details: { nickname: string | null; internal_notes: string | null } | undefined
  let photos: (PropertyPhoto & { signed_url: string | null })[] = []
  let statusHistory: PropertyStatusChange[] = []
  let events: PropertyEvent[] = []
  try {
    const rows = await propertyRequest<Property[]>(propertyPath(id))
    property = rows[0]
    if (property) {
      const privateRows = await propertyRequest<{ nickname: string | null; internal_notes: string | null }[]>(`property_private_details?property_id=eq.${id}&select=nickname,internal_notes`)
      details = privateRows[0]
      statusHistory = await propertyRequest<PropertyStatusChange[]>(`property_status_history?property_id=eq.${id}&select=id,from_status,to_status,changed_at&order=changed_at.desc,id.desc`)
      events = await propertyRequest<PropertyEvent[]>(`property_events?property_id=eq.${id}&select=id,event_type,title,starts_at,ends_at,notes&order=starts_at.asc`)
      const photoRows = await propertyRequest<PropertyPhoto[]>(`property_photos?property_id=eq.${id}&select=id,storage_path,original_filename,alt_text,usage_notes,is_cover,sort_order&order=sort_order.asc`)
      photos = await Promise.all(photoRows.map(async (photo) => {
        try {
          return { ...photo, signed_url: await createPrivateStorageSignedUrl('property-photos', photo.storage_path) }
        } catch (error) {
          console.error(`Could not create preview URL for property photo ${photo.id}:`, error)
          return { ...photo, signed_url: null }
        }
      }))
    }
  } catch {
    return <section className="properties-workspace"><h1>Property unavailable</h1><p className="property-message property-error" role="alert">Property details could not be loaded. Please try again.</p></section>
  }
  if (!property) notFound()
  return (
    <section className="properties-workspace">
      <div className="property-heading"><div><p className="dashboard-eyebrow">PROPERTY DETAILS</p><h1>{property.display_address || property.street_address}</h1><p>{property.city}, {property.state} {property.zip_code}</p></div></div>
      <PropertyForm property={property} nickname={details?.nickname} internalNotes={details?.internal_notes} savedPhotos={photos.map(photo => ({ id: photo.id, filename: photo.original_filename, altText: photo.alt_text, isCover: photo.is_cover, url: photo.signed_url }))} error={query.error} photoError={query.photoError} saved={query.saved === '1'} />

      <section className="property-record-section" aria-labelledby="property-events-heading">
        <div className="property-record-heading"><div><h2 id="property-events-heading">Property events</h2><p>Schedule open houses or record another property date. Times are shown in Pacific Time.</p></div></div>
        {query.eventError && <p className="property-message property-error" role="alert">{query.eventError}</p>}
        {query.eventSaved === '1' && <p className="property-message" role="status">Property event updated.</p>}
        <form action={createPropertyEvent} className="property-event-form">
          <input type="hidden" name="property_id" value={id} />
          <label><span>Event type</span><select name="event_type" defaultValue="open_house"><option value="open_house">Open house</option><option value="other">Other property event</option></select></label>
          <label><span>Title</span><input name="title" required maxLength={200} placeholder="e.g. Saturday open house" /></label>
          <label><span>Start date and time (Pacific)</span><input name="starts_at" type="datetime-local" required /></label>
          <label><span>End date and time (optional)</span><input name="ends_at" type="datetime-local" /></label>
          <label className="property-event-notes"><span>Notes (private)</span><textarea name="notes" rows={2} maxLength={2000} /></label>
          <button type="submit">Add event</button>
        </form>
        {events.length ? <div className="property-event-list">{events.map((event) => <article className="property-event-item" key={event.id}>
          <div><span className="property-event-tag">{event.event_type === 'open_house' ? 'Open house' : 'Property event'}</span><h3>{event.title}</h3><time dateTime={event.starts_at}>{formatPacificDateTime(event.starts_at)}</time>{event.ends_at && <span> – {formatPacificDateTime(event.ends_at)}</span>}{event.notes && <p>{event.notes}</p>}</div>
          <form action={deletePropertyEvent}><input type="hidden" name="property_id" value={id} /><input type="hidden" name="event_id" value={event.id} /><button type="submit" aria-label={`Remove ${event.title}`}>Remove</button></form>
        </article>)}</div> : <p className="property-record-empty">No property events scheduled.</p>}
      </section>
      <OutputPanel propertyId={id} saved={query.outputSaved === '1'} error={query.outputError} />

      <section className="property-record-section" aria-labelledby="property-history-heading">
        <div className="property-record-heading"><div><h2 id="property-history-heading">Status history</h2><p>Changes are recorded automatically when the property status is updated.</p></div></div>
        {statusHistory.length ? <ol className="property-status-history">{statusHistory.map((change) => <li key={change.id}>
          <time dateTime={change.changed_at}>{formatPacificDateTime(change.changed_at)}</time>
          <p>{change.from_status ? <><span>{displayStatus(change.from_status)}</span> <span aria-hidden="true">→</span> </> : null}<strong>{displayStatus(change.to_status)}</strong></p>
        </li>)}</ol> : <p className="property-record-empty">No status history recorded yet.</p>}
      </section>
    </section>
  )
}
