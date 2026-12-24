import Link from 'next/link'
import { createMarketingJobs } from './output-actions'
export function OutputPanel({propertyId,saved,error}:{propertyId:string;saved?:boolean;error?:string}) {
  return <section className="property-record-section">
    <div className="property-record-heading"><h2>Marketing outputs</h2><p>Choose a template in Marketing Studio, edit your draft, preview it, then download.</p></div>
    <div className="property-output-checklist">
      <Link className="property-button" href={`/dashboard/properties/${propertyId}/marketing`}>Create social PNG or print PDF</Link>
      <p>Available: Just Listed, Open House, Just Sold, rental cover, five-photo gallery, Letter flyer and tri-fold brochure.</p>
      <p>Email, newsletter, rental roundup and QR outputs remain unavailable.</p>
    </div>
    {saved && <p className="property-message" role="status">Website workflow selection recorded. This does not publish a listing.</p>}
    {error && <p className="property-message property-error" role="alert">{error}</p>}
    <form action={createMarketingJobs} className="property-output-checklist">
      <input type="hidden" name="property_id" value={propertyId}/>
      <label><input type="checkbox" name="output_type" value="website_listing" required/>Record a website listing follow-up</label>
      <button type="submit">Save follow-up selection</button>
    </form>
  </section>
}
