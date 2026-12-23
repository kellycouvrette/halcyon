'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { parseProperty, propertyPath, propertyRequest, type Property } from '@/lib/dashboard-properties'
import { supabaseStorageRequest } from '@/lib/supabase-server'

async function requireSession() {
  if (!await hasDashboardSession()) redirect('/dashboard')
}

const allowedPhotoTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxPhotoSize = 10 * 1024 * 1024
const maxPhotoCount = 5

export async function saveProperty(form: FormData) {
  await requireSession()
  const id = form.get('id')
  const edit = typeof id === 'string' && id.length > 0
  const destination = edit ? `/dashboard/properties/${id}` : '/dashboard/properties/new'
  const photos = form.getAll('photos').filter((entry): entry is File => entry instanceof File && entry.size > 0)
  const rawCoverIndex = form.get('cover_photo_index')
  const coverIndex = typeof rawCoverIndex === 'string' && rawCoverIndex !== '' ? Number(rawCoverIndex) : -1
  if (
    photos.length > maxPhotoCount ||
    photos.some((photo) => !allowedPhotoTypes.has(photo.type) || photo.size > maxPhotoSize) ||
    (coverIndex !== -1 && (!Number.isInteger(coverIndex) || coverIndex < 0 || coverIndex >= photos.length))
  ) {
    redirect(`${destination}?photoError=${encodeURIComponent('Choose up to 5 JPEG, PNG, or WebP photos, each no larger than 10 MB.')}`)
  }
  const parsed = parseProperty(form)
  if (!parsed.value) redirect(`${destination}?error=${encodeURIComponent(parsed.error || 'Invalid property details.')}`)
  const { nickname, internal_notes, ...fields } = parsed.value
  let savedId = edit ? id : ''
  let savingPhotos = false
  try {
    if (edit) {
      const rows = await propertyRequest<Property[]>(propertyPath(id), { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...fields, website_visible: fields.status === 'active' }) })
      if (rows.length !== 1) throw new Error('Property not found.')
    } else {
      const rows = await propertyRequest<Property[]>('properties', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ ...fields, website_visible: fields.status === 'active' }) })
      savedId = rows[0].id
    }
    await propertyRequest('property_private_details?on_conflict=property_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ property_id: savedId, nickname, internal_notes }),
    })
    if (photos.length > 0) {
      savingPhotos = true
      if (coverIndex >= 0) {
        await propertyRequest(`property_photos?property_id=eq.${savedId}&is_cover=eq.true`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ is_cover: false }),
        })
      }
      const sortOrderBase = Math.floor(Date.now() / 1000)
      for (const [index, photo] of photos.entries()) {
        const photoId = crypto.randomUUID()
        const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180) || 'photo'
        const storagePath = `${savedId}/${photoId}-${safeName}`
        await supabaseStorageRequest(`object/property-photos/${storagePath}`, {
          method: 'POST',
          headers: { 'Content-Type': photo.type, 'x-upsert': 'false' },
          body: await photo.arrayBuffer(),
        })
        await propertyRequest('property_photos', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            id: photoId,
            property_id: savedId,
            storage_path: storagePath,
            original_filename: photo.name.slice(0, 255),
            mime_type: photo.type,
            file_size_bytes: photo.size,
            alt_text: photo.name.replace(/\.[^.]+$/, '').slice(0, 300) || 'Property photo',
            usage_notes: null,
            is_cover: index === coverIndex,
            sort_order: sortOrderBase + index,
          }),
        })
      }
    }
  } catch (error) {
    console.error('Property save failed:', error)
    const photoError = savingPhotos
    const message = photoError ? 'Property details were saved, but one or more photos could not be uploaded. Please try again.' : 'Could not save all property details. Please try again.'
    redirect(`${savedId ? `/dashboard/properties/${savedId}` : destination}?${photoError ? 'photoError' : 'error'}=${encodeURIComponent(message)}`)
  }
  revalidatePath('/dashboard/properties')
  revalidatePath(`/dashboard/properties/${savedId}`)
  revalidatePath('/halcyon-properties')
  revalidatePath('/halcyon-properties/for-sale')
  revalidatePath('/halcyon-properties/for-rent')
  redirect(`/dashboard/properties/${savedId}?saved=1`)
}

export async function archiveProperty(form: FormData) {
  await requireSession()
  const id = form.get('id')
  if (typeof id !== 'string') redirect('/dashboard/properties')
  try {
    const rows = await propertyRequest<Property[]>(propertyPath(id), {
      method: 'PATCH', headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ status: 'inactive', archived_at: new Date().toISOString(), website_visible: false }),
    })
    if (rows.length !== 1) throw new Error('Property not found.')
  } catch {
    redirect(`/dashboard/properties/${id}?error=${encodeURIComponent('Could not archive this property.')}`)
  }
  revalidatePath('/dashboard/properties')
  redirect('/dashboard/properties?archived=1')
}
