import { NextResponse } from 'next/server'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest, type Property } from '@/lib/dashboard-properties'
import { rentalRoundupDocument, type RentalRoundupItem } from '@/lib/rental-roundup'
import { renderMarketingDocument } from '@/lib/marketing-renderer'

export const runtime = 'nodejs'
export const maxDuration = 60
const headers = { 'Cache-Control': 'private, no-store' }

async function rentalPhoto(propertyId: string) {
  try {
    const photos = await propertyRequest<{ storage_path: string }[]>(`property_photos?property_id=eq.${propertyId}&select=storage_path&order=is_cover.desc,sort_order.asc&limit=1`)
    const storagePath = photos[0]?.storage_path
    if (!storagePath || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return null
    const objectPath = storagePath.split('/').map(encodeURIComponent).join('/')
    const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/authenticated/property-photos/${objectPath}`, { headers: { apikey: process.env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${process.env.SUPABASE_SECRET_KEY}` }, cache: 'no-store', signal: AbortSignal.timeout(15000) })
    const mime = response.headers.get('content-type')?.split(';')[0]
    if (!response.ok || !['image/png', 'image/jpeg', 'image/webp'].includes(mime || '')) return null
    const bytes = Buffer.from(await response.arrayBuffer())
    if (bytes.length > 10 * 1024 * 1024) return null
    return `data:${mime};base64,${bytes.toString('base64')}`
  } catch { return null }
}

export async function POST(request: Request) {
  if (!await hasDashboardSession()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers })
  if (request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({ error: 'Invalid origin' }, { status: 403, headers })
  try {
    const properties = await propertyRequest<Property[]>('properties?select=id,street_address,unit_number,city,state,zip_code,price,bedrooms,bathrooms,square_footage,description&listing_category=eq.rental&status=eq.active&archived_at=is.null&order=updated_at.desc')
    const items: RentalRoundupItem[] = await Promise.all(properties.map(async property => ({ ...property, photo: await rentalPhoto(property.id) })))
    const html = rentalRoundupDocument(items)
    const result = await renderMarketingDocument(html, { template: 'flyer', format: 'square', headline: '', location: '', price: '', facts: '', description: '', listingLabel: '', eventDate: '', eventTime: '', contact: '', contactConfirmed: false, mailingAddress: '', photoIds: [] })
    let output = 'preview'
    try { output = (await request.clone().json()).output === 'download' ? 'download' : 'preview' } catch { /* preview request has no body */ }
    if (output === 'download') return new NextResponse(result.file, { headers: { ...headers, 'Content-Type': result.mime, 'Content-Disposition': 'attachment; filename="halcyon-weekly-rental-roundup.pdf"' } })
    return NextResponse.json({ previews: result.previews, previewMime: result.previewMime, width: result.width, height: result.height, pages: result.previews.length, extension: result.extension }, { headers })
  } catch (error) {
    console.error('[weekly-rental-roundup]', error)
    return NextResponse.json({ error: 'Unable to render the weekly rental roundup.' }, { status: 400, headers })
  }
}
