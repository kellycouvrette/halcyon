export const marketingTemplates = {
  cover: 'Just Listed', 'open-house': 'Open House', sold: 'Just Sold', rental: 'Individual rental',
  collage: 'Five-photo gallery', flyer: 'Letter flyer', trifold: 'Six-panel tri-fold',
} as const
export type MarketingDraft = {
  template: keyof typeof marketingTemplates
  format: 'square' | 'feed' | 'story'
  headline: string; location: string; price: string; facts: string; description: string
  eventDate: string; eventTime: string; contact: string; contactConfirmed: boolean
  photoIds: string[]
}
export function validateDraft(input: unknown): MarketingDraft {
  if (!input || typeof input !== 'object') throw Error('Invalid draft.')
  const d = input as MarketingDraft
  if (!Object.hasOwn(marketingTemplates, d.template) || !['square','feed','story'].includes(d.format)) throw Error('Choose a template and size.')
  for (const [key, limit] of Object.entries({ headline:120, location:160, price:80, facts:160, description:600, eventDate:80, eventTime:80, contact:300 })) {
    const value = d[key as keyof MarketingDraft]
    if (typeof value !== 'string' || value.length > limit) throw Error(`Check ${key}: maximum ${limit} characters.`)
  }
  if (!Array.isArray(d.photoIds) || d.photoIds.length > 5 || d.photoIds.some(id => typeof id !== 'string' || !/^[a-f\d-]{36}$/i.test(id))) throw Error('Choose valid photos.')
  if (new Set(d.photoIds).size !== d.photoIds.length) throw Error('Choose different photos for each slot.')
  const count = ['collage','trifold'].includes(d.template) ? 5 : 1
  if (d.photoIds.length !== count) throw Error(`This template needs ${count} selected photo${count === 1 ? '' : 's'}.`)
  if (d.template === 'open-house' && (!d.eventDate.trim() || !d.eventTime.trim())) throw Error('Enter the confirmed open house date and Pacific time.')
  if (d.contact.trim() && d.contactConfirmed !== true) throw Error('Confirm the contact details before export.')
  return d
}
const escape = (v: string) => v.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
export function documentSize(d: MarketingDraft) {
  return d.template === 'flyer' ? {width:816,height:1056,pdf:true} : d.template === 'trifold' ? {width:1056,height:816,pdf:true} : {width:1080,height:d.format === 'story' ? 1920 : d.format === 'feed' ? 1350 : 1080,pdf:false}
}
// One document feeds both the rendered preview and the exported file.
// Assets must be data URLs supplied by the server, never user-provided URLs.
export function marketingDocument(d: MarketingDraft, photos: string[], logo: string, fonts: {serif:string;sans:string}) {
  const {width,height,pdf} = documentSize(d)
  const img = (i:number) => `<img class="photo" src="${photos[i]}" alt="Selected property photograph">`
  const brand = `<img class="logo" src="${logo}" alt="Halcyon Real Estate">`
  const heading = `<h1>${escape(d.headline)}</h1><p>${escape(d.location)}</p><hr><h2>${escape(d.price)}</h2><p>${escape(d.facts)}</p>`
  const contact = `<footer>${escape(d.contactConfirmed && d.contact.trim() ? d.contact : 'DRAFT · Contact details pending confirmation')}</footer>`
  const description = `<p class="description">${escape(d.description)}</p>`
  let content: string
  if (d.template === 'collage') content = `<article class="sheet collage"><div class="top">${img(0)}${img(1)}</div><div class="strip">${brand}<p>${escape(d.headline)}</p></div><div class="bottom">${img(2)}${img(3)}${img(4)}</div></article>`
  else if (d.template === 'flyer') content = `<article class="sheet flyer">${brand}${img(0)}<section>${heading}${description}</section>${contact}</article>`
  else if (d.template === 'trifold') content = `<article class="sheet fold outside"><section>${img(1)}<div class="pad"><h2>Property at a glance</h2><p>${escape(d.facts)}</p><p>${escape(d.price)}</p></div></section><section class="back pad">${brand}<h2>Property information</h2>${contact}<small>Draft layout. Confirm fold, margins and bleed with your printer.</small></section><section>${brand}${img(0)}<div class="pad">${heading}</div></section></article><article class="sheet fold inside"><section>${img(2)}<div class="pad"><h2>${escape(d.headline)}</h2>${description}</div></section><section class="stack">${img(3)}${img(4)}</section><section class="pad"><h2>Listing details</h2><p>${escape(d.location)}</p><p>${escape(d.facts)}</p><h2>${escape(d.price)}</h2>${contact}</section></article>`
  else content = `<article class="sheet cover">${img(0)}<div class="shade"></div>${brand}<section class="copy"><p class="event">${escape(marketingTemplates[d.template])}</p>${d.template === 'open-house' ? `<p class="event-time">${escape(d.eventDate)} · ${escape(d.eventTime)} Pacific</p>` : ''}${heading}${description}</section>${contact}</article>`
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face{font-family:BrandSerif;src:url('${fonts.serif}')}@font-face{font-family:BrandSans;src:url('${fonts.sans}')}
  @page{size:${width}px ${height}px;margin:0}*{box-sizing:border-box}body{margin:0;background:white;color:#202525;font-family:BrandSans,Arial}h1,h2,p,figure{margin:0}h1,h2{font-family:BrandSerif,Georgia;font-weight:400;overflow-wrap:anywhere}h1{font-size:54px;line-height:1.15}h2{font-size:34px}p{font-size:24px;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere}hr{border:0;border-top:3px solid #b9975b;width:85px;margin:24px 0}.sheet{width:${width}px;height:${height}px;position:relative;overflow:hidden;break-after:page}.sheet:last-child{break-after:auto}.photo{display:block;object-fit:cover;width:100%;height:100%;min-height:0;min-width:0}.logo{display:block;object-fit:contain;width:200px;height:90px;background:white;padding:12px}.cover>.photo,.shade{position:absolute;inset:0}.shade{background:linear-gradient(transparent 20%,rgba(0,0,0,.94))}.cover>.logo{position:absolute;left:56px;top:40px}.copy{position:absolute;bottom:145px;left:64px;right:64px;color:white}.copy>*+*{margin-top:16px}.event{font-size:52px;letter-spacing:4px;color:#e0c18c;text-transform:uppercase}.event-time{font-size:30px}.description{font-size:24px;line-height:1.5}footer{padding:24px;background:#171a1a;color:white;font-size:18px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.cover>footer{position:absolute;bottom:0;width:100%}.collage{display:grid;grid-template-rows:40% 16% 44%;gap:0}.top,.bottom{display:grid;gap:10px;min-height:0}.top{grid-template-columns:1fr 1fr}.bottom{grid-template-columns:1fr 1fr 1fr}.strip{display:flex;align-items:center;justify-content:space-around;padding:20px;gap:20px}.strip p{max-width:650px}.flyer{padding:36px;display:flex;flex-direction:column;gap:18px}.flyer>.photo{height:380px;flex-shrink:0}.flyer section{flex:1}.flyer h1{font-size:34px}.flyer h2{font-size:26px}.flyer p{font-size:18px}.flyer hr{margin:12px 0}.flyer footer{font-size:14px}.fold{display:grid}.outside{grid-template-columns:348px 354px 354px}.inside{grid-template-columns:354px 354px 348px}.fold>section{min-width:0;min-height:0;border-right:1px solid #ddd;overflow:hidden}.fold .photo{height:280px}.fold .logo{margin:16px auto}.pad{padding:26px}.fold h1{font-size:28px}.fold h2{font-size:25px}.fold p,.fold .description{font-size:17px;line-height:1.5}.fold hr{margin:18px 0}.fold footer{font-size:15px;margin-top:28px}.back{display:flex;flex-direction:column;gap:32px}.back small{margin-top:auto;color:#666}.fold .stack{display:grid;grid-template-rows:1fr 1fr;gap:8px}.fold .stack .photo{height:100%}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  </style></head><body data-pdf="${pdf}">${content}</body></html>`
}
