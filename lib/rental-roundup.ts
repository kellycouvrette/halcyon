export type RentalRoundupItem = {
  street_address: string
  unit_number: string | null
  city: string
  state: string
  zip_code: string
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  square_footage: number | null
  description: string | null
  photo: string | null
}

const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!))
const trimDescription = (value: string | null) => {
  const text = (value || 'Comfortable living in a well-located Halcyon rental.').replace(/\s+/g, ' ').trim()
  return text.length > 230 ? `${text.slice(0, 227).trimEnd()}…` : text
}
const address = (item: RentalRoundupItem) => `${item.street_address}${item.unit_number ? ` ${item.unit_number}` : ''}, ${item.city}, ${item.state} ${item.zip_code}`
const facts = (item: RentalRoundupItem) => [
  item.bedrooms === null ? null : `${item.bedrooms} Bed${item.bedrooms === 1 ? '' : 's'}`,
  item.bathrooms === null ? null : `${item.bathrooms} Bath${item.bathrooms === 1 ? '' : 's'}`,
  item.square_footage === null ? null : `${item.square_footage.toLocaleString('en-US')} SqFt`,
].filter(Boolean).join(' | ')
const price = (item: RentalRoundupItem) => item.price === null ? 'Contact for current rent' : `$${Number(item.price).toLocaleString('en-US', { maximumFractionDigits: 0 })}`

export function rentalRoundupDocument(items: RentalRoundupItem[]) {
  const pages: string[] = []
  for (let pageStart = 0; pageStart < Math.max(items.length, 1); pageStart += 4) {
    const pageItems = items.slice(pageStart, pageStart + 4)
    const hero = pageItems[0]?.photo ? ` style="background-image:url('${pageItems[0].photo}')"` : ''
    const cards = pageItems.length ? pageItems.map((item, index) => `<article class="listing-card ${index % 2 ? 'silver' : 'black'}">
      <div class="listing-photo">${item.photo ? `<img src="${item.photo}" alt="${escape(address(item))}">` : '<span>Photo coming soon</span>'}</div>
      <div class="listing-copy"><h2>${escape(address(item))}</h2><strong>${escape(facts(item))} | ${escape(price(item))}</strong><p>${escape(trimDescription(item.description))}</p></div>
    </article>`).join('') : '<div class="empty-roundup">No active rental listings are available.</div>'
    pages.push(`<main class="sheet roundup-page" data-template="rental-roundup">
      <header class="roundup-hero"${hero}><div class="hero-shade"></div><div class="hero-copy"><h1>AVAILABLE RENTALS</h1><p>HALCYON REAL ESTATE</p></div></header>
      <section class="roundup-list">${cards}</section>
      <footer class="roundup-footer">Ginger Couvrette &nbsp; | &nbsp; 858-243-5304 &nbsp; | &nbsp; gingercouvrette@yahoo.com &nbsp; | &nbsp; CalDRE #01915672</footer>
    </main>`)
  }
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page{size:8.5in 11in;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#111;font-family:Arial,Helvetica,sans-serif;color:#fff}.sheet{width:816px;height:1056px;position:relative;overflow:hidden;break-after:page;background:#080909}.sheet:last-child{break-after:auto}.roundup-hero{height:230px;position:relative;background-color:#151717;background-position:center;background-size:cover}.hero-shade{position:absolute;inset:0;background:rgba(0,0,0,.32)}.hero-copy{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;text-shadow:2px 2px 4px #000}.hero-copy h1{font-size:49px;line-height:1.02;letter-spacing:1px;margin:0}.hero-copy p{font-size:34px;font-weight:700;line-height:1.1;margin:8px 0 0}.roundup-list{height:770px;display:grid;grid-template-rows:repeat(4,1fr)}.listing-card{display:grid;grid-template-columns:175px 1fr;gap:16px;padding:12px 28px;align-items:center;min-height:0}.listing-card.silver{background:linear-gradient(90deg,#d4d4d1,#f1f1ee);color:#151717;grid-template-columns:1fr 175px}.listing-card.silver .listing-photo{grid-column:2;grid-row:1}.listing-card.silver .listing-copy{grid-column:1;grid-row:1}.listing-photo{height:142px;background:#252828;display:flex;align-items:center;justify-content:center;overflow:hidden}.listing-photo img{width:100%;height:100%;object-fit:contain;background:#252828}.listing-photo span{font-size:13px;color:#d7d7d2;text-align:center}.listing-copy{min-width:0}.listing-copy h2{font-size:20px;line-height:1.12;margin:0 0 4px;font-weight:800}.listing-copy strong{display:block;font-size:16px;line-height:1.2;margin-bottom:5px}.listing-copy p{font-size:14px;line-height:1.25;margin:0;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.roundup-footer{height:56px;padding:18px 20px;background:#080909;color:#f6f5f2;font-size:14px;white-space:nowrap;text-align:center}.empty-roundup{display:grid;place-items:center;font-size:24px;color:#ddd}
    </style></head><body>${pages.join('')}</body></html>`
}
