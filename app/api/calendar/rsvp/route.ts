import { NextResponse } from 'next/server'
import { adminPropertyRequest } from '@/lib/dashboard-properties'
import { verifyCalendarRsvpToken } from '@/lib/calendar-email'

const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

function page(message: string, status = 200) {
  return new NextResponse(`<!doctype html><html><head><meta charset="utf-8"><title>Halcyon appointment</title></head><body style="font-family:Arial,sans-serif;padding:32px;color:#17201d"><h1 style="font-weight:400">Halcyon Real Estate</h1><p>${message}</p></body></html>`, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const attendeeId = url.searchParams.get('attendee') || ''
  const response = url.searchParams.get('response') || ''
  const revision = Number(url.searchParams.get('revision'))
  const token = url.searchParams.get('token') || ''
  if (!uuid(attendeeId) || !['accepted', 'declined'].includes(response) || !Number.isInteger(revision) || revision < 0 || !token || !verifyCalendarRsvpToken(attendeeId, revision, token)) {
    return page('This appointment response link is invalid or has expired.', 400)
  }
  try {
    const attendee = (await adminPropertyRequest<{ id: string; event_id: string; response_status: string; removed_at: string | null }[]>(
      `calendar_attendees?id=eq.${attendeeId}&external_email=not.is.null&select=id,event_id,response_status,removed_at`,
    ))[0]
    if (!attendee || attendee.removed_at || attendee.response_status !== 'pending') return page('This appointment response is no longer available.', 409)
    const event = (await adminPropertyRequest<{ id: string; revision: number; status: string }[]>(
      `calendar_events?id=eq.${attendee.event_id}&select=id,revision,status`,
    ))[0]
    if (!event || event.status !== 'active' || event.revision !== revision) return page('This appointment has changed and needs a new invitation.', 409)
    const updated = await adminPropertyRequest<{ id: string }[]>(`calendar_attendees?id=eq.${attendeeId}&response_status=eq.pending`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({ response_status: response, responded_at: new Date().toISOString() }),
    })
    if (updated.length !== 1) return page('This appointment response is no longer available.', 409)
    return page(`Your appointment response was recorded as ${response}.`)
  } catch {
    return page('We could not record this appointment response. Please contact the organizer.', 500)
  }
}
