import 'server-only'

import type { Property as SiteProperty } from './site-data'
import { createPrivateStorageSignedUrl } from './supabase-server'
import { propertyRequest } from './dashboard-properties'

type ListingCategory = 'sale' | 'rental'
type ListingFilter = 'for-sale' | 'for-rent' | undefined

type DatabaseProperty = {
  id: string
  street_address: string
  unit_number: string | null
  city: string
  state: string
  zip_code: string
  display_address: string | null
  listing_category: ListingCategory
  status: string
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  square_footage: number | null
  listing_start_date: string | null
}

type PropertyPhoto = {
  property_id: string
  storage_path: string
  original_filename: string
  alt_text: string
  is_cover: boolean
  sort_order: number
}

function formatPrice(price: number | null, category: ListingCategory) {
  if (price === null) return null
  const formatted = `$${price.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
  return category === 'rental' ? `${formatted}/mo` : formatted
}

export async function getPublicProperties(filter?: ListingFilter): Promise<SiteProperty[]> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) return []

  const category = filter === 'for-sale' ? 'sale' : filter === 'for-rent' ? 'rental' : null
  const categoryFilter = category ? `&listing_category=eq.${category}` : ''
  const records = await propertyRequest<DatabaseProperty[]>(
    `properties?select=id,street_address,unit_number,city,state,zip_code,display_address,listing_category,status,price,bedrooms,bathrooms,square_footage,listing_start_date&status=eq.active&archived_at=is.null${categoryFilter}&order=updated_at.desc&limit=100`,
  )
  if (records.length === 0) return []

  const ids = records.map((property) => property.id)
  const photos = await propertyRequest<PropertyPhoto[]>(
    `property_photos?select=property_id,storage_path,original_filename,alt_text,is_cover,sort_order&property_id=in.(${ids.join(',')})&order=sort_order.asc`,
  )
  const photosByProperty = new Map<string, PropertyPhoto[]>()
  for (const photo of photos) {
    const group = photosByProperty.get(photo.property_id) ?? []
    group.push(photo)
    photosByProperty.set(photo.property_id, group)
  }

  return Promise.all(records.map(async (property): Promise<SiteProperty> => {
    const propertyPhotos = photosByProperty.get(property.id) ?? []
    const image = propertyPhotos.find((photo) => photo.is_cover) ?? propertyPhotos[0]
    let imageUrl = ''
    if (image) {
      try {
        imageUrl = await createPrivateStorageSignedUrl('property-photos', image.storage_path, 60 * 60 * 24)
      } catch (error) {
        console.error(`Could not create public listing image URL for ${property.id}:`, error)
      }
    }

    const fullAddress = [property.street_address, property.unit_number ? `Unit ${property.unit_number}` : null].filter(Boolean).join(' ')
    const displayAddress = property.display_address || fullAddress
    return {
      slug: property.id,
      dedupeAddress: `${fullAddress}, ${property.city}, ${property.state} ${property.zip_code}`,
      title: displayAddress,
      status: property.listing_category === 'sale' ? 'for-sale' : 'for-rent',
      price: formatPrice(property.price, property.listing_category),
      beds: property.bedrooms,
      baths: property.bathrooms,
      sqft: property.square_footage,
      address: `${property.city}, ${property.state} ${property.zip_code}`,
      date: property.listing_start_date ?? '',
      image: imageUrl,
    }
  }))
}
