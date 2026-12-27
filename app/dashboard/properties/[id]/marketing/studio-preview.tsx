'use client'
import { useState } from 'react'
import { marketingTemplates, type MarketingDraft } from '@/lib/marketing-document'
type Photo = {id:string;url:string|null;filename:string}
type Rendered = {previews:string[];previewMime:string;extension:string;width:number;height:number}
async function responseError(response: Response, fallback: string) {
  const body = await response.text()
  try {
    const result = JSON.parse(body) as {error?: unknown}
    if (typeof result.error === 'string' && result.error) return result.error
  } catch { /* Vercel/platform failures may return non-JSON responses. */ }
  return `${fallback} (HTTP ${response.status}).`
}
export function StudioPreview({propertyId,initial,photos}:{propertyId:string;initial:MarketingDraft;photos:Photo[]}) {
  const [draft,setDraft] = useState(initial)
  const [rendered,setRendered] = useState<Rendered|null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  function update(patch:Partial<MarketingDraft>) { setDraft({...draft,...patch});setRendered(null);setError('') }
  const count = draft.template === 'open-house-mailer' ? 2 : ['collage','trifold'].includes(draft.template) ? 5 : 1
  const print = ['flyer','trifold','open-house-mailer'].includes(draft.template)
  async function preview() {
    setBusy(true);setError('');setRendered(null)
    try {
      const response = await fetch(`/dashboard/properties/${propertyId}/marketing/download`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)})
      if (!response.ok) throw Error(await responseError(response, 'Unable to render.'))
      const result = await response.json()
      setRendered(result)
    } catch(e) {setError(e instanceof Error?e.message:'Unable to render.')} finally {setBusy(false)}
  }
  function download() {
    if (!rendered) return
    fetch(`/dashboard/properties/${propertyId}/marketing/download`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...draft,output:'download'})}).then(async response=>{if(!response.ok)throw Error(await responseError(response,'Download failed.'));const url=URL.createObjectURL(await response.blob());const a=document.createElement('a');a.href=url;a.download=`halcyon-${draft.template}.${rendered.extension}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}).catch(e=>setError(e instanceof Error?e.message:'Download failed.'))
  }
  return <div className="studio-editor">
    <fieldset className="studio-fields" disabled={busy}><legend>Prepare your artwork</legend>
      <label>Template<select value={draft.template} onChange={e=>{const template=e.target.value as MarketingDraft['template'];const nextCount=template==='open-house-mailer'?2:['collage','trifold'].includes(template)?5:1;const listingLabel=template==='open-house'?'Open House':template==='rental'?'For Rent':template==='sold'?'Just Sold':template==='collage'?'For Sale':'Just Listed';update({template,listingLabel,photoIds:photos.slice(0,nextCount).map(p=>p.id)})}}>{Object.entries(marketingTemplates).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      {!print && <label>Size<select value={draft.format} onChange={e=>update({format:e.target.value as MarketingDraft['format']})}><option value="square">Square · 1080 × 1080</option><option value="feed">Feed · 1080 × 1350</option><option value="story">Story · 1080 × 1920</option></select></label>}
      <div className="studio-photo-slots">{Array.from({length:count},(_,i)=><label key={i}>Photo {i+1}{draft.template==='trifold' && [' · Cover',' · Flap',' · Introduction',' · Inside top',' · Inside bottom'][i]}<select value={draft.photoIds[i]||''} onChange={e=>{const ids=[...draft.photoIds];ids[i]=e.target.value;update({photoIds:ids})}}><option value="">Choose a photo</option>{photos.map(p=><option key={p.id} value={p.id}>{p.filename}</option>)}</select></label>)}</div>
      {(['headline','location','price','facts'] as const).map(key=><label key={key}>{({headline:'Address / headline',location:'City / supporting text',price:'Price',facts:'Property facts'})[key]}<input value={draft[key]} maxLength={key==='headline'?120:key==='price'?80:160} onChange={e=>update({[key]:e.target.value})}/></label>)}
      {draft.template==='collage' && <label>Gallery type<select value={draft.listingLabel} onChange={e=>update({listingLabel:e.target.value})}><option>For Sale</option><option>For Rent</option><option>Open House</option><option>Just Listed</option><option>Just Sold</option></select></label>}
      {draft.template==='open-house-mailer' && <><label>Confirmed date<input value={draft.eventDate} placeholder="Saturday, December 26" maxLength={80} onChange={e=>update({eventDate:e.target.value})}/></label><label>Time (Pacific)<input value={draft.eventTime} placeholder="1-4 PM" maxLength={80} onChange={e=>update({eventTime:e.target.value})}/></label><label>Return / mailing address<textarea rows={2} maxLength={300} placeholder="Leave blank until the mailing address is confirmed" value={draft.mailingAddress} onChange={e=>update({mailingAddress:e.target.value})}/></label></>}
      {draft.template==='open-house' && <><label>Confirmed date<input value={draft.eventDate} placeholder="Saturday, December 26" maxLength={80} onChange={e=>update({eventDate:e.target.value})}/></label><label>Time (Pacific)<input value={draft.eventTime} placeholder="1–4 PM" maxLength={80} onChange={e=>update({eventTime:e.target.value})}/></label></>}
      <label>Marketing description<textarea rows={4} maxLength={600} value={draft.description} onChange={e=>update({description:e.target.value})}/></label>
      <label>Broker contact and disclosures<textarea rows={3} maxLength={300} placeholder="Leave blank for a draft placeholder" value={draft.contact} onChange={e=>update({contact:e.target.value,contactConfirmed:false})}/></label>
      <label className="studio-confirm"><input type="checkbox" checked={draft.contactConfirmed} onChange={e=>update({contactConfirmed:e.target.checked})}/>I have confirmed these contact and disclosure details.</label>
      <p>Edits apply only to this draft. Review all facts before sharing.</p>
      {print && <p>Print draft: confirm fold, margins and bleed with your printer. QR omitted because this site has no individual property page.</p>}
      <button className="property-button" type="button" onClick={preview}>{busy?'Rendering…':'Preview final output'}</button>
    </fieldset>
    <section className="studio-result" aria-label="Final artwork preview" aria-busy={busy}>
      {error && <p className="property-message property-error" role="alert">{error}</p>}
      {rendered ? <><div className="studio-result-toolbar"><span>{rendered.width} × {rendered.height} · {rendered.previews.length} page(s)</span><button className="property-button" onClick={download}>Download {rendered.extension.toUpperCase()}</button></div>{rendered.previews.map((png,i)=><figure key={i}><img src={`data:${rendered.previewMime};base64,${png}`} alt={`Final ${draft.template} preview, page ${i+1}`} /><figcaption>{draft.template==='trifold'?(i===0?'Outside: flap · back · front cover':'Inside: introduction · photos · details'):`Page ${i+1}`}</figcaption></figure>)}</> : <div className="studio-preview-empty"><h2>{marketingTemplates[draft.template]}</h2><p>{busy?'Preparing your selected photos and text…':'Choose photos, edit the text, then preview your final artwork here.'}</p><p>Every edit requires a fresh preview before download.</p></div>}
    </section>
  </div>
}
