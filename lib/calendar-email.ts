import 'server-only'
import { propertyRequest } from './dashboard-properties'
import { createHmac, timingSafeEqual } from 'node:crypto'

export function normalizeCalendarEmail(value: string) {
  const email = value.trim().toLowerCase()
  if (email.length > 254 || !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw Error('Enter a valid external email address.')
  return email
}

export async function checkCalendarRecipient(email: string, enforceTestMode: boolean) {
  const normalized = normalizeCalendarEmail(email)
  const matches = await propertyRequest<{email:string|null;unsubscribed:boolean;suppressed:boolean}[]>(
    `contacts?email=ilike.${encodeURIComponent(normalized)}&select=email,unsubscribed,suppressed&limit=100`,
  )
  if (matches.some(contact => contact.email?.toLowerCase() === normalized && (contact.unsubscribed || contact.suppressed))) {
    throw Error('This address is unsubscribed or suppressed in CRM.')
  }
  if (enforceTestMode) {
    if (process.env.EMAIL_TEST_MODE !== 'true' && process.env.EMAIL_TEST_MODE !== 'false') throw Error('EMAIL_TEST_MODE must be explicitly configured.')
    if (process.env.EMAIL_TEST_MODE === 'true' && normalized !== process.env.EMAIL_TEST_RECIPIENT?.trim().toLowerCase()) {
      throw Error('Test mode only allows EMAIL_TEST_RECIPIENT.')
    }
  }
  return normalized
}

const escapeHtml = (value:string) => value.replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]||character))
type CalendarMessageEvent = {title:string;description:string|null;location:string|null;all_day:boolean;starts_at:string|null;ends_at:string|null;start_date:string|null;end_date:string|null}

function calendarSecret() {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) throw Error('Calendar RSVP signing is not configured.')
  return secret
}

export function calendarRsvpToken(attendeeId:string,eventRevision:number) {
  return createHmac('sha256',calendarSecret()).update(`${attendeeId}:${eventRevision}`).digest('base64url')
}

export function verifyCalendarRsvpToken(attendeeId:string,eventRevision:number,token:string) {
  try {
    const expected=Buffer.from(calendarRsvpToken(attendeeId,eventRevision))
    const supplied=Buffer.from(token)
    return expected.length===supplied.length&&timingSafeEqual(expected,supplied)
  } catch { return false }
}

function icsEscape(value:string) { return value.replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n') }
function icsUtc(value:string) { return new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z') }

export function calendarIcs(event:CalendarMessageEvent,eventId:string,organizerEmail:string,kind:'invitation'|'update'|'cancellation',attendeeEmail?:string) {
  const method=kind==='cancellation'?'CANCEL':'REQUEST'
  const stamp=icsUtc(new Date().toISOString())
  let start:string,end:string
  if(event.all_day) {
    start=(event.start_date||'').replace(/-/g,'')
    end=(event.end_date||event.start_date||'').replace(/-/g,'')
  } else {
    start=icsUtc(event.starts_at!)
    end=icsUtc(event.ends_at!)
  }
  const lines=['BEGIN:VCALENDAR','PRODID:-//Halcyon Real Estate//Calendar//EN','VERSION:2.0',`METHOD:${method}`,'BEGIN:VEVENT',`UID:${eventId}@halcyonca.com`,`DTSTAMP:${stamp}`,...(event.all_day?[`DTSTART;VALUE=DATE:${start}`,`DTEND;VALUE=DATE:${end}`]:[`DTSTART:${start}`,`DTEND:${end}`]),`SUMMARY:${icsEscape(event.title)}`,`DESCRIPTION:${icsEscape(event.description||'')}`,...(event.location?[`LOCATION:${icsEscape(event.location)}`]:[]),`ORGANIZER:mailto:${organizerEmail}`,...(attendeeEmail?[`ATTENDEE;RSVP=TRUE:mailto:${attendeeEmail}`]:[]),`SEQUENCE:0`,`STATUS:${kind==='cancellation'?'CANCELLED':'CONFIRMED'}`,'END:VEVENT','END:VCALENDAR']
  return lines.join('\r\n')+'\r\n'
}

export function calendarInvitationMessage(event:CalendarMessageEvent, organizerEmail:string, kind:'invitation'|'update'|'cancellation') {
  const date = (value:string) => new Intl.DateTimeFormat('en-US',{timeZone:'UTC',dateStyle:'full'}).format(new Date(`${value}T12:00:00Z`))
  const time = (value:string) => new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',dateStyle:'full',timeStyle:'short'}).format(new Date(value))
  const endDate = event.end_date ? new Date(Date.parse(`${event.end_date}T12:00:00Z`)-86400000).toISOString().slice(0,10) : ''
  const when = event.all_day
    ? `${date(event.start_date!)}${endDate!==event.start_date?` through ${date(endDate)}`:''} (all day, Pacific time)`
    : `${time(event.starts_at!)} to ${time(event.ends_at!)} (Pacific time)`
  const heading = kind==='cancellation'?'Appointment canceled':kind==='update'?'Updated appointment invitation':'Appointment invitation'
  const subject = `${heading}: ${event.title}`
  const description = event.description?.trim() ? `<p>${escapeHtml(event.description).replace(/\r?\n/g,'<br>')}</p>` : ''
  const body = `<h1>${escapeHtml(heading)}</h1><p><strong>${escapeHtml(event.title)}</strong></p><p><strong>Organizer:</strong> ${escapeHtml(organizerEmail)}</p><p><strong>When:</strong> ${escapeHtml(when)}</p>${event.location?`<p><strong>Location:</strong> ${escapeHtml(event.location)}</p>`:''}${description}<p>${kind==='cancellation'?'This appointment has been canceled.':'The attached calendar file contains the meeting details. Use your calendar application to respond.'}</p>`
  return {subject,body}
}
