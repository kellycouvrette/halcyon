'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
import { supabaseStorageRequest } from '@/lib/supabase-server'

async function guard() { if (!await hasDashboardSession()) redirect('/dashboard') }

export async function removePropertyPhotoById(propertyId: string, photoId: string): Promise<{ success: true } | { error: string }> {
  await guard()
  if (!/^[0-9a-f-]{36}$/i.test(propertyId) || !/^[0-9a-f-]{36}$/i.test(photoId)) {
    return { error: 'Could not remove this photo. Refresh the page and try again.' }
  }

  try {
    const matches = await propertyRequest<{ id: string; storage_path: string }[]>(
      `property_photos?id=eq.${photoId}&property_id=eq.${propertyId}&select=id,storage_path`,
    )
    const photo = matches[0]
    if (!photo) return { error: 'This photo is no longer attached to the property.' }

    await supabaseStorageRequest(`object/property-photos/${photo.storage_path}`, { method: 'DELETE' })
    await propertyRequest(`property_photos?id=eq.${photoId}&property_id=eq.${propertyId}`, { method: 'DELETE' })
    revalidatePath(`/dashboard/properties/${propertyId}`)
    return { success: true }
  } catch (error) {
    console.error('Property photo removal failed:', error)
    return { error: 'Could not remove this photo. Please try again.' }
  }
}
