import 'server-only'
import { supabaseAdminDatabaseRequest, supabaseDatabaseRequest, supabasePublicDatabaseRequest } from './supabase-server'

export const propertyStatuses = ['draft', 'coming_soon', 'active', 'pending', 'leased', 'sold', 'withdrawn', 'inactive'] as const
export type PropertyStatus = (typeof propertyStatuses)[number]

export type Property = {
  id: string
  street_address: string
  unit_number: string | null
  city: string
  state: string
  zip_code: string
  display_address: string | null
  property_type: string | null
  listing_category: 'sale' | 'rental'
  status: PropertyStatus
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  square_footage: number | null
  description: string | null
  listing_start_date: string | null
  website_visible: boolean
  archived_at: string | null
  updated_at: string
}

export type PropertyInput = Omit<Property, 'id' | 'website_visible' | 'archived_at' | 'updated_at'>

export function parseProperty(form: FormData): { value?: PropertyInput & { nickname: string | null; internal_notes: string | null }; error?: string } {
  const read = (name: string) => {
    const value = form.get(name)
    return typeof value === 'string' ? value.trim() : ''
  }
  const text = (name: string, limit: number) => {
    const value = read(name)
    if (value.length > limit) throw new Error(`${name.replaceAll('_', ' ')} is too long.`)
    return value || null
  }
  const number = (name: string, maximum: number, decimals: number, positive = false) => {
    const raw = read(name)
    if (!raw) return null
    const pattern = decimals === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${decimals}})?$`)
    if (!pattern.test(raw)) throw new Error(`Enter a valid ${name.replaceAll('_', ' ')}.`)
    const value = Number(raw)
    if (!Number.isFinite(value) || value > maximum || (positive && value === 0)) throw new Error(`Enter a valid ${name.replaceAll('_', ' ')}.`)
    return value
  }
  try {
    const street_address = read('street_address')
    const city = read('city')
    const state = read('state').toUpperCase()
    const zip_code = read('zip_code')
    if (!street_address || street_address.length > 200 || !city || city.length > 100 || !/^[A-Z]{2}$/.test(state) || !/^\d{5}(?:-\d{4})?$/.test(zip_code)) {
      throw new Error('Enter a street address, city, two-letter state, and valid ZIP code.')
    }
    const category = read('listing_category')
    const status = read('status')
    if (category !== 'sale' && category !== 'rental') throw new Error('Choose sale or rental.')
    if (!propertyStatuses.includes(status as PropertyStatus)) throw new Error('Choose a valid listing status.')
    const listing_start_date = read('listing_start_date')
    if (listing_start_date && (!/^\d{4}-\d{2}-\d{2}$/.test(listing_start_date) || Number.isNaN(Date.parse(`${listing_start_date}T00:00:00Z`)))) throw new Error('Enter a valid listing date.')
    return { value: {
      street_address, city, state, zip_code,
      unit_number: text('unit_number', 50),
      display_address: text('display_address', 300),
      property_type: text('property_type', 100),
      listing_category: category,
      status: status as PropertyStatus,
      price: number('price', 9999999999.99, 2),
      bedrooms: number('bedrooms', 100, 0),
      bathrooms: number('bathrooms', 999.99, 2),
      square_footage: number('square_footage', 100000000, 0, true),
      description: text('description', 10000),
      listing_start_date: listing_start_date || null,
      nickname: text('nickname', 100),
      internal_notes: text('internal_notes', 10000),
    } }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Check the property details.' }
  }
}

export async function propertyRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return supabaseDatabaseRequest<T>(path, init)
}

export async function publicPropertyRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return supabasePublicDatabaseRequest<T>(path, init)
}

export async function adminPropertyRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return supabaseAdminDatabaseRequest<T>(path, init)
}

export function propertyPath(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid property ID.')
  return `properties?id=eq.${id}`
}
