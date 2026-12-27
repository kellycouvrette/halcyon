'use client'
import { useState } from 'react'
export function MarketingControls({ propertyId, photoCount }: { propertyId:string; photoCount:number }) {
 const [template,setTemplate]=useState('cover'), [photo,setPhoto]=useState('0'), [caption,setCaption]=useState('')
 const url=`/dashboard/properties/${propertyId}/marketing/download?template=${template}&photo=${photo}&caption=${encodeURIComponent(caption)}`
 return <div className="marketing-controls"><label>Template<select value={template} onChange={e=>setTemplate(e.target.value)}><option value="cover">Just Listed / Property cover</option><option value="rentals">Available rentals</option></select></label><label>Photo<select value={photo} onChange={e=>setPhoto(e.target.value)}>{Array.from({length:Math.max(photoCount,1)},(_,i)=><option key={i} value={i}>Photo {i+1}</option>)}</select></label><label>Caption (optional)<textarea value={caption} maxLength={500} onChange={e=>setCaption(e.target.value)} placeholder="Edit marketing copy without changing the property record." /></label><a className="property-primary-link" href={url}>Download artwork</a></div>
}
