'use server'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
const outputs = new Set(['website_listing','instagram_feed','instagram_story','facebook_post','open_house_graphic','trifold_brochure','single_page_flyer','email_announcement','newsletter_inclusion','qr_code'])
export async function createMarketingJobs(form: FormData) {
  if (!await hasDashboardSession()) redirect('/dashboard')
  const propertyId = String(form.get('property_id') || '')
  const selected = form.getAll('output_type').filter((v): v is string => typeof v === 'string' && outputs.has(v))
  if (!/^[0-9a-f-]{36}$/i.test(propertyId) || !selected.length) redirect(`/dashboard/properties/${propertyId}?outputError=Select at least one output.`)
  try { await propertyRequest('marketing_jobs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(selected.map(output_type => ({ property_id: propertyId, output_type, selected_photo_ids: [], options: {} }))) }) } catch { redirect(`/dashboard/properties/${propertyId}?outputError=Could not save output selections.`) }
  revalidatePath(`/dashboard/properties/${propertyId}`); redirect(`/dashboard/properties/${propertyId}?outputSaved=1`)
}
