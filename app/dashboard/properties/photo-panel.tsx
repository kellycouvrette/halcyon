import { removePropertyPhoto } from './photo-actions'
type Photo = { id:string; storage_path:string; original_filename:string; alt_text:string; usage_notes:string|null; is_cover:boolean; sort_order:number }
export function PhotoPanel({ propertyId, photos }: { propertyId:string; photos:Photo[] }) {
 return <div className="property-card"><h2>Saved photos</h2>{photos.length === 0 ? <p className="property-help">Photos you save with this property will appear here.</p> : <p className="property-help">Photos stay private unless intentionally approved for public content.</p>}{photos.map(photo=><div key={photo.id} className="property-photo-row"><span>{photo.original_filename}{photo.is_cover ? ' · Cover' : ''}</span><form action={removePropertyPhoto}><input type="hidden" name="property_id" value={propertyId}/><input type="hidden" name="photo_id" value={photo.id}/><input type="hidden" name="storage_path" value={photo.storage_path}/><button type="submit">Remove</button></form></div>)}</div>
}
