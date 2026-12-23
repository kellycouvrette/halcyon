import Link from 'next/link'
import { saveProperty, archiveProperty } from './actions'
import { propertyStatuses, type Property } from '@/lib/dashboard-properties'
import { PhotoSelection, type SavedPhoto } from './photo-selection'

export function PropertyForm({ property, nickname, internalNotes, savedPhotos = [], error, photoError, saved }: { property?: Property; nickname?: string | null; internalNotes?: string | null; savedPhotos?: SavedPhoto[]; error?: string; photoError?: string; saved?: boolean }) {
  const field = (name: keyof Property, label: string, required = false, type = 'text', step?: string) => <label key={name}>
    <span>{label}</span><input name={name} type={type} required={required} step={step} defaultValue={property?.[name] == null ? '' : String(property[name])} />
  </label>
  return <>
    {error && <p className="property-message property-error" role="alert">{error}</p>}
    {saved && <p className="property-message" role="status">Property saved.</p>}
    {property?.archived_at && <p className="property-message" role="status">Archived property. It is no longer in the current listings.</p>}
    <p className="property-publish-note">Set the status to Active to automatically show this listing on its public For Sale or For Rent page. Other statuses remain off the public site.</p>
    <form action={saveProperty} className="property-form">
      {property && <input type="hidden" name="id" value={property.id} />}
      <div className="property-form-grid">
        {field('street_address', 'Street address', true)}
        {field('unit_number', 'Unit number')}
        {field('city', 'City', true)}
        {field('state', 'State (two letters)', true)}
        {field('zip_code', 'ZIP code', true)}
        {field('display_address', 'Display address')}
        {field('property_type', 'Property type')}
        <label><span>Listing category</span><select name="listing_category" defaultValue={property?.listing_category || 'sale'}><option value="sale">For sale</option><option value="rental">For rent</option></select></label>
        <label><span>Status</span><select name="status" defaultValue={property?.status || 'draft'}>{propertyStatuses.map(status => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select></label>
        {field('price', 'Asking price or monthly rent ($)', false, 'number', '0.01')}
        {field('bedrooms', 'Bedrooms', false, 'number', '1')}
        {field('bathrooms', 'Bathrooms', false, 'number', '0.01')}
        {field('square_footage', 'Square footage', false, 'number', '1')}
        {field('listing_start_date', 'Listing start date', false, 'date')}
      </div>
      <label><span>Public description</span><textarea name="description" rows={5} defaultValue={property?.description || ''} /></label>
      <PhotoSelection savedPhotos={savedPhotos} propertyId={property?.id} />
      <div className="property-private-fields">
        <h2>Internal details</h2><p>These details are for the private workspace.</p>
        <label><span>Internal label</span><input name="nickname" defaultValue={nickname || ''} /></label>
        <label><span>Internal notes</span><textarea name="internal_notes" rows={4} defaultValue={internalNotes || ''} /></label>
      </div>
      <div className="property-form-actions"><button type="submit">Save property</button><Link href="/dashboard/properties">Back to properties</Link></div>
    </form>
    {photoError && <p className="property-message property-error" role="alert">{photoError}</p>}
    {property && !property.archived_at && <form action={archiveProperty} className="property-archive-form">
      <input type="hidden" name="id" value={property.id} />
      <button type="submit">Archive property</button>
      <span>Archiving preserves the record and removes it from current listings.</span>
    </form>}
  </>
}
