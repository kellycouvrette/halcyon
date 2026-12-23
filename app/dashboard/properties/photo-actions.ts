'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
import { supabaseStorageRequest } from '@/lib/supabase-server'

const allowed = new Set(['image/jpeg', 'image/png', 'image/webp'])
async function guard() { if (!await hasDashboardSession()) redirect('/dashboard') }
export async function uploadPropertyPhoto(form: FormData) {
  await guard()
  const id = String(form.get('property_id') || ''), file = form.get('photo')
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(file instanceof File) || !allowed.has(file.type) || file.size < 1 || file.size > 10485760) redirect(`/dashboard/properties/${id}?photoError=Invalid image. Use JPEG, PNG, or WebP up to 10 MB.`)
  const photoId = crypto.randomUUID(), path = `${id}/${photoId}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`
  try {
    await supabaseStorageRequest(`object/property-photos/${path}`, { method: 'POST', headers: { 'Content-Type': file.type, 'x-upsert': 'false' }, body: await file.arrayBuffer() })
    const alt = String(form.get('alt_text') || '').trim().slice(0, 300), notes = String(form.get('usage_notes') || '').trim().slice(0, 2000)
    await propertyRequest('property_photos', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: photoId, property_id: id, storage_path: path, original_filename: file.name.slice(0, 255), mime_type: file.type, file_size_bytes: file.size, alt_text: alt, usage_notes: notes || null, is_cover: form.get('is_cover') === 'on' }) })
} catch (error) {
  console.error('Photo upload failed:', error)
  redirect(`/dashboard/properties/${id}?photoError=Photo upload failed.`)
}  revalidatePath(`/dashboard/properties/${id}`); redirect(`/dashboard/properties/${id}?photoSaved=1`)
}
export async function removePropertyPhoto(form: FormData) {
  await guard(); const id = String(form.get('property_id') || ''), photo = String(form.get('photo_id') || ''), path = String(form.get('storage_path') || '')
  try { await propertyRequest(`property_photos?id=eq.${photo}`, { method: 'DELETE' }); if (path) await supabaseStorageRequest(`object/property-photos/${path}`, { method: 'DELETE' }) } catch { redirect(`/dashboard/properties/${id}?photoError=Could not remove photo.`) }
  revalidatePath(`/dashboard/properties/${id}`); redirect(`/dashboard/properties/${id}?photoSaved=1`)
}
