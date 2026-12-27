'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
import { pacificLocalDateTimeToIso } from '@/lib/pacific-time'

async function requireSession() {
  if (!await hasDashboardSession()) redirect('/dashboard')
}

function validId(value: FormDataEntryValue | null): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export async function createPropertyEvent(form: FormData) {
  await requireSession()
  const propertyId = form.get('property_id')
  if (!validId(propertyId)) redirect('/dashboard/properties')

  const eventType = form.get('event_type')
  const title = String(form.get('title') ?? '').trim()
  const startValue = String(form.get('starts_at') ?? '')
  const endValue = String(form.get('ends_at') ?? '')
  const notes = String(form.get('notes') ?? '').trim()
  const destination = `/dashboard/properties/${propertyId}`

  if ((eventType !== 'open_house' && eventType !== 'other') || !title || title.length > 200 || notes.length > 2000) {
    redirect(`${destination}?eventError=${encodeURIComponent('Check the event type, title, and notes.')}`)
  }

  let startsAt: string
  let endsAt: string | null
  try {
    startsAt = pacificLocalDateTimeToIso(startValue)
    endsAt = endValue ? pacificLocalDateTimeToIso(endValue) : null
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Enter a valid Pacific date and time.'
    redirect(`${destination}?eventError=${encodeURIComponent(message)}`)
  }
  if (endsAt && new Date(endsAt) <= new Date(startsAt)) {
    redirect(`${destination}?eventError=${encodeURIComponent('The end time must be after the start time.')}`)
  }

  try {
    await propertyRequest('property_events', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        property_id: propertyId,
        event_type: eventType,
        title,
        starts_at: startsAt,
        ends_at: endsAt,
        timezone: 'America/Los_Angeles',
        notes: notes || null,
        is_public: false,
      }),
    })
  } catch (error) {
    console.error('Property event save failed:', error)
    const message = 'Could not save this event. Check its date/time or make sure it is not a duplicate.'
    redirect(`${destination}?eventError=${encodeURIComponent(message)}`)
  }

  revalidatePath(destination)
  redirect(`${destination}?eventSaved=1`)
}

export async function deletePropertyEvent(form: FormData) {
  await requireSession()
  const propertyId = form.get('property_id')
  const eventId = form.get('event_id')
  if (!validId(propertyId) || !validId(eventId)) redirect('/dashboard/properties')

  const destination = `/dashboard/properties/${propertyId}`
  try {
    await propertyRequest(`property_events?id=eq.${eventId}&property_id=eq.${propertyId}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    })
  } catch (error) {
    console.error('Property event removal failed:', error)
    redirect(`${destination}?eventError=${encodeURIComponent('Could not remove this event. Please try again.')}`)
  }

  revalidatePath(destination)
  redirect(`${destination}?eventSaved=1`)
}
