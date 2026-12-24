import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyPath, propertyRequest, type Property } from '@/lib/dashboard-properties'
import { StudioPreview } from './studio-preview'
import { CopyPanel } from './copy-panel'

export default async function MarketingPreviewPage({params}:{params:Promise<{id:string}>}) {
  if (!await hasDashboardSession()) redirect('/dashboard')
  const {id} = await params
  const p = (await propertyRequest<Property[]>(propertyPath(id)))[0]
  if (!p) notFound()
  const photos = await propertyRequest<{id:string;original_filename:string}[]>(`property_photos?property_id=eq.${id}&select=id,original_filename&order=is_cover.desc,sort_order.asc`)
  return <section className="properties-workspace"><div className="property-heading"><div><p className="dashboard-eyebrow">MARKETING STUDIO</p><h1>Create your artwork</h1><p>Preview and download social graphics, flyers and brochures.</p></div><Link href={`/dashboard/properties/${id}`} className="property-secondary-link">Back to property</Link></div>
    <StudioPreview propertyId={id} photos={photos.map(photo=>({id:photo.id,filename:photo.original_filename,url:null}))} initial={{template:p.listing_category==='rental'?'rental':'cover',format:'square',headline:[p.street_address,p.unit_number].filter(Boolean).join(' '),location:`${p.city}, ${p.state} ${p.zip_code}`,price:p.price===null?'':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(p.price)+(p.listing_category==='rental'?' / Month':''),facts:[p.bedrooms===null?null:`${p.bedrooms} beds`,p.bathrooms===null?null:`${p.bathrooms} baths`,p.square_footage===null?null:`${p.square_footage.toLocaleString('en-US')} sq ft`].filter(Boolean).join(' · '),description:p.description||'',listingLabel:p.listing_category==='rental'?'For Rent':'Just Listed',eventDate:'',eventTime:'',contact:'',contactConfirmed:false,mailingAddress:'',photoIds:photos.slice(0,1).map(photo=>photo.id)}}/>
    <CopyPanel propertyId={id}/>
  </section>
}
