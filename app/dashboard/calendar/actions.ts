'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getDashboardAccessContext } from '@/lib/dashboard-auth'
import { adminPropertyRequest, propertyRequest } from '@/lib/dashboard-properties'
import { pacificLocalDateTimeToIso } from '@/lib/pacific-time'
import { calendarInvitationMessage, calendarIcs, checkCalendarRecipient, normalizeCalendarEmail } from '@/lib/calendar-email'
import { ResendRejectedError, sendResendEmail } from '@/lib/resend-email'

const categories = new Set(['client_meeting','property_showing','open_house','property_inspection','maintenance_appointment','closing','lease_related','office_meeting','personal_reminder','other'])
const uuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
const date = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value
const read = (form: FormData, name: string) => String(form.get(name) || '').trim()
const nextDate = (value: string) => new Date(Date.parse(`${value}T00:00:00Z`) + 86400000).toISOString().slice(0,10)
const calendarFormFields = ['title','category','starts_at','ends_at','start_date','end_date','location','description','property_id','contact_id','all_day']

function redirectCreateFormError(form: FormData, message: string) {
  const query = new URLSearchParams({ error: message, create: '1' })
  for (const field of calendarFormFields) {
    const value = form.get(field)
    if (typeof value === 'string' && value) query.set(field, value)
  }
  if (message.includes('date and time')) query.set('field', read(form, 'starts_at') ? 'ends_at' : 'starts_at')
  else if (message.includes('end must be after')) query.set('field', 'ends_at')
  redirect(`/dashboard/calendar?${query.toString()}`)
}

async function actor() {
  const context = await getDashboardAccessContext()
  if (!context) redirect('/dashboard')
  const rows = await propertyRequest<{role:string}[]>(`dashboard_users?user_id=eq.${context.user.id}&select=role`)
  if (!rows[0]) redirect('/dashboard')
  return { id: context.user.id, role: rows[0].role, email: context.user.email||'Halcyon Real Estate Services' }
}

function eventInput(form: FormData) {
  const title = read(form,'title'), description = read(form,'description'), location = read(form,'location')
  const category = read(form,'category') || 'other', allDay = form.get('all_day') === 'on'
  const propertyId = read(form,'property_id'), contactId = read(form,'contact_id')
  if (!title || title.length > 200 || description.length > 5000 || location.length > 500 || !categories.has(category)) throw Error('Check the event title, category, and text lengths.')
  if ((propertyId && !uuid(propertyId)) || (contactId && !uuid(contactId))) throw Error('Choose a valid property or contact.')
  let range: Record<string, string | null>
  if (allDay) {
    const start = read(form,'start_date'), end = read(form,'end_date') || start
    if (!date(start) || !date(end) || end < start) throw Error('Choose a valid all-day date range.')
    range = { start_date: start, end_date: nextDate(end), starts_at: null, ends_at: null }
  } else {
    const start = pacificLocalDateTimeToIso(read(form,'starts_at'))
    const end = pacificLocalDateTimeToIso(read(form,'ends_at'))
    if (Date.parse(end) <= Date.parse(start)) throw Error('The end must be after the start.')
    range = { start_date: null, end_date: null, starts_at: start, ends_at: end }
  }
  return { title, description: description || null, location: location || null, category, all_day: allDay,
    ...range, property_id: propertyId || null, contact_id: contactId || null, timezone: 'America/Los_Angeles' }
}

function selectedAssignees(form: FormData, user: {id:string;role:string}) {
  const ids = [...new Set(form.getAll('assignee_id').map(String).filter(Boolean))]
  if (ids.length && !['owner','admin'].includes(user.role)) throw Error('Only owners and administrators can directly assign events.')
  if (ids.some(value => !uuid(value) || value === user.id)) throw Error('Choose valid other users to assign.')
  return ids
}

function selectedInvitees(form: FormData, userId: string) {
  const ids = [...new Set(form.getAll('invitee_id').map(String).filter(Boolean))]
  if (ids.some(value => !uuid(value) || value === userId)) throw Error('Choose valid other dashboard users to invite.')
  return ids
}

async function checkActiveAttendees(ids: string[]) {
  if (!ids.length) return
  const active = await propertyRequest<{user_id:string}[]>(`dashboard_users?user_id=in.(${ids.join(',')})&is_active=eq.true&select=user_id`)
  if (active.length !== ids.length) throw Error('Choose active dashboard users to invite or assign.')
}

async function addInternalAttendees(eventId: string, ids: string[], mode: 'assigned'|'invited', organizerId: string) {
  if (!ids.length) return
  await propertyRequest('calendar_attendees', {
    method:'POST', headers:{Prefer:'return=minimal'},
    body:JSON.stringify(ids.map(userId => ({event_id:eventId,user_id:userId,mode,response_status:mode==='assigned'?'assigned':'pending',invited_by:organizerId}))),
  })
}

async function selectedExternalAttendees(form: FormData) {
  const contactIds = [...new Set(form.getAll('external_contact_id').map(String).filter(Boolean))]
  const raw = read(form,'external_emails')
  if (raw.length > 5000 || contactIds.some(id=>!uuid(id))) throw Error('Check the external attendee selection.')
  const typed = raw.split(/[\n,;]+/).map(value=>value.trim()).filter(Boolean)
  if (contactIds.length + typed.length > 50) throw Error('Choose at most 50 external attendees.')
  const contacts = contactIds.length ? await propertyRequest<{id:string;email:string|null;unsubscribed:boolean;suppressed:boolean}[]>(
    `contacts?id=in.(${contactIds.join(',')})&archived_at=is.null&select=id,email,unsubscribed,suppressed`,
  ) : []
  if (contacts.length !== contactIds.length || contacts.some(contact=>!contact.email)) {
    throw Error('Selected contacts must have a usable email address.')
  }
  const selected = new Map<string,string|null>()
  for (const email of typed) selected.set(normalizeCalendarEmail(email),null)
  for (const contact of contacts) selected.set(normalizeCalendarEmail(contact.email!),contact.id)
  const activeMembers = selected.size ? await propertyRequest<{email:string}[]>('dashboard_users?is_active=eq.true&select=email') : []
  if ([...selected.keys()].some(email=>activeMembers.some(member=>member.email.toLowerCase()===email))) {
    throw Error('A dashboard user must be added as an internal invitee, not an external address.')
  }
  return [...selected].map(([external_email,contact_id])=>({external_email,contact_id}))
}

async function addExternalAttendees(eventId:string, selected:{external_email:string;contact_id:string|null}[], organizerId:string) {
  if (!selected.length) return
  await propertyRequest('calendar_attendees',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify(
    selected.map(attendee=>({event_id:eventId,user_id:null,...attendee,mode:'invited',response_status:'pending',invited_by:organizerId})),
  )})
}

export async function saveCalendarEvent(form: FormData) {
  const user = await actor()
  const id = read(form,'id')
  let savedEventId = id
  let offerEmailConfirmation = false
  try {
    const fields = eventInput(form)
    const assignees = selectedAssignees(form, user)
    const invitees = selectedInvitees(form, user.id)
    const external = await selectedExternalAttendees(form)
    offerEmailConfirmation = invitees.length > 0 || external.length > 0
    if (assignees.some(id => invitees.includes(id))) throw Error('Choose either direct assignment or invitation for each user.')
    await checkActiveAttendees([...assignees,...invitees])
    if (id) {
      if (!uuid(id)) throw Error('Invalid event.')
      const manageAssignees = form.get('manage_assignees') === '1'
      const manageInvitees = form.get('manage_invitees') === '1'
      const manageExternal = form.get('manage_external') === '1'
      if (manageAssignees && !['owner','admin'].includes(user.role)) throw Error('Only owners and administrators can directly assign events.')
      const current = manageAssignees || manageInvitees
        ? await propertyRequest<{id:string;user_id:string;mode:string}[]>(`calendar_attendees?event_id=eq.${id}&user_id=not.is.null&removed_at=is.null&select=id,user_id,mode`)
        : []
      const existingExternal = manageExternal ? await propertyRequest<{id:string;external_email:string}[]>(
        `calendar_attendees?event_id=eq.${id}&external_email=not.is.null&removed_at=is.null&select=id,external_email`,
      ) : []
      if (current.some(attendee => attendee.mode==='assigned'&&invitees.includes(attendee.user_id) || attendee.mode==='invited'&&assignees.includes(attendee.user_id))) {
        throw Error('Remove an existing assignment or invitation and save before changing its type.')
      }
      const updated = await propertyRequest<{id:string}[]>(`calendar_events?id=eq.${id}&organizer_id=eq.${user.id}&status=eq.active`,
        { method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify(fields) })
      if (updated.length !== 1) throw Error('Only the organizer can edit an active event.')
      if (manageAssignees) {
        const existingIds = new Set(current.filter(attendee=>attendee.mode==='assigned').map(attendee => attendee.user_id))
        const additions = assignees.filter(userId => !existingIds.has(userId))
        await addInternalAttendees(id,additions,'assigned',user.id)
        const active = await propertyRequest<{user_id:string}[]>('dashboard_users?is_active=eq.true&select=user_id')
        const activeIds = new Set(active.map(member => member.user_id))
        const removals = current.filter(attendee => attendee.mode==='assigned'&&activeIds.has(attendee.user_id) && !assignees.includes(attendee.user_id))
        if (removals.length) await propertyRequest(`calendar_attendees?id=in.(${removals.map(attendee => attendee.id).join(',')})`, {method:'PATCH',body:JSON.stringify({removed_at:new Date().toISOString()})})
      }
      if (manageInvitees) {
        const existingIds = new Set(current.filter(attendee=>attendee.mode==='invited').map(attendee=>attendee.user_id))
        await addInternalAttendees(id,invitees.filter(userId=>!existingIds.has(userId)),'invited',user.id)
        const removed = current.filter(attendee=>attendee.mode==='invited'&&!invitees.includes(attendee.user_id))
        if (removed.length) await propertyRequest(`calendar_attendees?id=in.(${removed.map(attendee=>attendee.id).join(',')})`,{method:'PATCH',body:JSON.stringify({removed_at:new Date().toISOString()})})
      }
      if (manageExternal) {
        const currentEmails = new Set(existingExternal.map(attendee=>attendee.external_email.toLowerCase()))
        await addExternalAttendees(id,external.filter(attendee=>!currentEmails.has(attendee.external_email)),user.id)
        const removed = existingExternal.filter(attendee=>!external.some(value=>value.external_email===attendee.external_email.toLowerCase()))
        if (removed.length) await propertyRequest(`calendar_attendees?id=in.(${removed.map(attendee=>attendee.id).join(',')})`,
          {method:'PATCH',body:JSON.stringify({removed_at:new Date().toISOString()})})
      }
    } else {
      const created = await propertyRequest<{id:string}[]>('calendar_events',
        { method:'POST', headers:{Prefer:'return=representation'}, body:JSON.stringify({ ...fields, organizer_id:user.id }) })
      if (!created[0]) throw Error('Could not create the event.')
      savedEventId = created[0].id
      if (assignees.length || invitees.length || external.length) {
        try {
          await addInternalAttendees(created[0].id,assignees,'assigned',user.id)
          await addInternalAttendees(created[0].id,invitees,'invited',user.id)
          await addExternalAttendees(created[0].id,external,user.id)
        } catch {
          await propertyRequest(`calendar_events?id=eq.${created[0].id}&organizer_id=eq.${user.id}`,
            { method:'PATCH', body:JSON.stringify({status:'canceled'}) })
          throw Error('Could not assign the selected users. The event was canceled; try again.')
        }
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not save the event.'
    if (!id) redirectCreateFormError(form, message)
    redirect(`/dashboard/calendar?error=${encodeURIComponent(message)}`)
  }
  revalidatePath('/dashboard/calendar')
  revalidatePath('/dashboard')
  redirect(`/dashboard/calendar?saved=1${savedEventId&&offerEmailConfirmation?`&send_event=${encodeURIComponent(savedEventId)}`:''}`)
}

export async function sendCalendarInvitations(form: FormData) {
  const user = await actor()
  const eventId = read(form, 'event_id')
  if (!uuid(eventId)) redirect('/dashboard/calendar?error=Invalid%20event.')
  try {
    const event = (await propertyRequest<SendEvent[]>(`calendar_events?id=eq.${eventId}&organizer_id=eq.${user.id}&status=eq.active&select=id,organizer_id,title,description,location,all_day,starts_at,ends_at,start_date,end_date,status,revision`))[0]
    if (!event) throw Error('Only the organizer can send invitations for this event.')
    const attendees = await propertyRequest<{id:string;user_id:string|null;external_email:string|null;removed_at:string|null;response_status:string}[]>(`calendar_attendees?event_id=eq.${eventId}&mode=eq.invited&removed_at=is.null&response_status=neq.declined&select=id,user_id,external_email,removed_at,response_status`)
    const userIds = attendees.map(attendee => attendee.user_id).filter((value): value is string => Boolean(value))
    const members = userIds.length ? await propertyRequest<{user_id:string;email:string}[]>(`dashboard_users?user_id=in.(${userIds.join(',')})&is_active=eq.true&select=user_id,email`) : []
    const failures: string[] = []
    for (const attendee of attendees) {
      const recipient = attendee.user_id
        ? members.find(member => member.user_id === attendee.user_id)?.email?.trim().toLowerCase()
        : attendee.external_email
      if (!recipient) { failures.push('an attendee with no usable email'); continue }
      try {
        const normalized = attendee.external_email ? await checkCalendarRecipient(recipient, false) : recipient
        const sender = calendarSender(user.email)
        assertCalendarEmailConfiguration(sender)
        const prior = await adminPropertyRequest<Delivery[]>(`calendar_invitation_deliveries?attendee_id=eq.${attendee.id}&select=id,event_revision,message_kind,status,resend_message_id,error_code`)
        if (prior.some(delivery => delivery.message_kind === 'invitation' && delivery.status === 'sent')) continue
        const record = (await adminPropertyRequest<Delivery[]>('calendar_invitation_deliveries', { method:'POST', headers:{Prefer:'return=representation'}, body:JSON.stringify({attendee_id:attendee.id,event_revision:event.revision,message_kind:'invitation',status:'pending'}) }))[0]
        if (!record) throw Error('Could not create the delivery record.')
        const locked = await adminPropertyRequest<Delivery[]>(`calendar_invitation_deliveries?id=eq.${record.id}&status=eq.pending&resend_message_id=is.null`, { method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify({status:'sending',error_code:null}) })
        if (locked.length !== 1) continue
        const message = calendarInvitationMessage(event,user.email,'invitation')
        const ics = calendarIcs(event,event.id,user.email,'invitation',normalized)
        const messageId = await sendResendEmail(`calendar:${attendee.id}:${event.revision}:invitation`,[normalized],message.subject,message.body,true,[{filename:'halcyon-appointment.ics',content:Buffer.from(ics,'utf8').toString('base64'),content_type:'text/calendar; charset=UTF-8'}],sender,user.email,true)
        await adminPropertyRequest(`calendar_invitation_deliveries?id=eq.${record.id}&status=eq.sending`, { method:'PATCH', body:JSON.stringify({status:'sent',resend_message_id:messageId,sent_at:new Date().toISOString()}) })
      } catch (error) {
        failures.push(error instanceof Error ? error.message : 'an invitation')
      }
    }
    if (failures.length) throw Error(`Some invitations could not be sent: ${failures.join('; ')}`)
  } catch (error) {
    redirect(`/dashboard/calendar?error=${encodeURIComponent(error instanceof Error?error.message:'Could not send invitations.')}`)
  }
  revalidatePath('/dashboard/calendar')
  redirect('/dashboard/calendar?sent=1')
}

export async function cancelCalendarEvent(form: FormData) {
  const user = await actor()
  const id = read(form,'id')
  if (!uuid(id)) redirect('/dashboard/calendar?error=Invalid%20event.')
  try {
    const updated = await propertyRequest<{id:string}[]>(`calendar_events?id=eq.${id}&organizer_id=eq.${user.id}&status=eq.active`,
      { method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify({status:'canceled'}) })
    if (updated.length !== 1) throw Error('Only the organizer can cancel an active event.')
  } catch (error) {
    redirect(`/dashboard/calendar?error=${encodeURIComponent(error instanceof Error ? error.message : 'Could not cancel event.')}`)
  }
  revalidatePath('/dashboard/calendar')
  revalidatePath('/dashboard')
  redirect('/dashboard/calendar?canceled=1')
}

export async function respondCalendarInvitation(form: FormData) {
  const user = await actor()
  const id = read(form,'attendee_id')
  const response = read(form,'response')
  if (!uuid(id) || !['accepted','declined'].includes(response)) redirect('/dashboard/calendar?error=Invalid%20invitation%20response.')
  try {
    const updated = await propertyRequest<{id:string}[]>(`calendar_attendees?id=eq.${id}&user_id=eq.${user.id}&removed_at=is.null&mode=eq.invited&response_status=eq.pending`, {
      method:'PATCH', headers:{Prefer:'return=representation'}, body:JSON.stringify({response_status:response}),
    })
    if (updated.length !== 1) throw Error('This invitation is no longer pending.')
  } catch (error) {
    redirect(`/dashboard/calendar?error=${encodeURIComponent(error instanceof Error?error.message:'Could not respond to invitation.')}`)
  }
  revalidatePath('/dashboard/calendar')
  revalidatePath('/dashboard')
  redirect('/dashboard/calendar?responded=1')
}

export async function acknowledgeCalendarCancellation(form: FormData) {
  const user = await actor()
  const id = read(form,'attendee_id')
  if (!uuid(id)) redirect('/dashboard/calendar?error=Invalid%20notice.')
  try {
    const rows = await propertyRequest<{id:string}[]>(`calendar_attendees?id=eq.${id}&user_id=eq.${user.id}&cancellation_seen_at=is.null&select=id`)
    if (rows.length !== 1) throw Error('This notice is no longer available.')
    await propertyRequest(`calendar_attendees?id=eq.${id}&user_id=eq.${user.id}&cancellation_seen_at=is.null`, {
      method:'PATCH', body:JSON.stringify({cancellation_seen_at:new Date().toISOString()}),
    })
  } catch (error) {
    redirect(`/dashboard/calendar?error=${encodeURIComponent(error instanceof Error?error.message:'Could not dismiss notice.')}`)
  }
  revalidatePath('/dashboard/calendar')
  revalidatePath('/dashboard')
  redirect('/dashboard/calendar?responded=1')
}

export async function recordExternalCalendarResponse(form: FormData) {
  const user = await actor()
  const id = read(form,'attendee_id'), response = read(form,'response')
  if (!uuid(id) || !['accepted','declined'].includes(response)) redirect('/dashboard/calendar?error=Invalid%20external%20response.')
  try {
    const attendees = await propertyRequest<{event_id:string}[]>(`calendar_attendees?id=eq.${id}&user_id=is.null&removed_at=is.null&mode=eq.invited&response_status=eq.pending&select=event_id`)
    const eventId = attendees[0]?.event_id
    if (!eventId) throw Error('This invitation is no longer pending.')
    const events = await propertyRequest<{id:string}[]>(`calendar_events?id=eq.${eventId}&organizer_id=eq.${user.id}&status=eq.active&select=id`)
    if (events.length !== 1) throw Error('Only the organizer can record this response.')
    await propertyRequest(`calendar_attendees?id=eq.${id}&response_status=eq.pending`, {method:'PATCH',body:JSON.stringify({response_status:response})})
  } catch (error) {
    redirect(`/dashboard/calendar?error=${encodeURIComponent(error instanceof Error?error.message:'Could not record response.')}`)
  }
  revalidatePath('/dashboard/calendar')
  redirect('/dashboard/calendar?responded=1')
}

type Delivery = {id:string;event_revision:number;message_kind:string;status:string;resend_message_id:string|null;error_code:string|null}
type ExternalAttendee = {id:string;event_id:string;external_email:string;removed_at:string|null;response_status:string}
type SendEvent = {id:string;organizer_id:string;title:string;description:string|null;location:string|null;all_day:boolean;starts_at:string|null;ends_at:string|null;start_date:string|null;end_date:string|null;status:string;revision:number}

function calendarSender(organizerEmail:string) {
  const normalized = organizerEmail.trim().toLowerCase()
  return normalized.endsWith('@halcyonca.com') ? normalized : 'meetings@halcyonca.com'
}

function assertCalendarEmailConfiguration(sender:string) {
  const mode=process.env.EMAIL_TEST_MODE
  if(mode!=='true'&&mode!=='false') throw Error('EMAIL_TEST_MODE must be explicitly true or false.')
  if(!process.env.RESEND_API_KEY) throw Error('Calendar email configuration is incomplete.')
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) throw Error('Calendar sender or reply address is invalid.')
}

export async function sendExternalCalendarInvitation(form: FormData) {
  const user=await actor()
  const attendeeId=read(form,'attendee_id'),kind=read(form,'kind')
  if(!uuid(attendeeId)||!['invitation','update','cancellation'].includes(kind)||read(form,'confirm_delivery')!=='yes') {
    redirect('/dashboard/calendar?error=Confirm%20the%20external%20email%20before%20sending.')
  }
  try {
    const attendee=(await propertyRequest<ExternalAttendee[]>(`calendar_attendees?id=eq.${attendeeId}&external_email=not.is.null&select=id,event_id,external_email,removed_at,response_status`))[0]
    if(!attendee) throw Error('External attendee not found.')
    const event=(await propertyRequest<SendEvent[]>(`calendar_events?id=eq.${attendee.event_id}&organizer_id=eq.${user.id}&select=id,organizer_id,title,description,location,all_day,starts_at,ends_at,start_date,end_date,status,revision`))[0]
    if(!event) throw Error('Only the organizer can send this invitation.')
    if(read(form,'event_revision')!==String(event.revision)) throw Error('The event changed. Refresh and review the email preview before sending.')
    const prior=await adminPropertyRequest<Delivery[]>(`calendar_invitation_deliveries?attendee_id=eq.${attendeeId}&select=id,event_revision,message_kind,status,resend_message_id,error_code`)
    const invitationSent=prior.some(delivery=>delivery.message_kind==='invitation'&&delivery.status==='sent')
    const cancellationSent=prior.some(delivery=>delivery.message_kind==='cancellation'&&delivery.status==='sent')
    if(kind==='invitation'&&(event.status!=='active'||attendee.removed_at||attendee.response_status==='declined'||invitationSent)) throw Error('This attendee cannot receive a new invitation.')
    if(kind==='update'&&(event.status!=='active'||attendee.removed_at||!prior.some(delivery=>delivery.message_kind==='invitation'&&delivery.status==='sent'&&delivery.event_revision<event.revision))) throw Error('An update requires a changed, previously sent invitation.')
    if(kind==='cancellation'&&((event.status!=='canceled'&&!attendee.removed_at)||!invitationSent||cancellationSent)) throw Error('This cancellation is unavailable or was already sent.')
    const recipient=await checkCalendarRecipient(attendee.external_email,false)
    const sender=calendarSender(user.email)
    assertCalendarEmailConfiguration(sender)
    const existing=prior.find(delivery=>delivery.event_revision===event.revision&&delivery.message_kind===kind)
    if(existing&&['sent','sending'].includes(existing.status)) throw Error('This message was sent or its delivery is still being checked. Do not send it again.')
    const record=existing||(await adminPropertyRequest<Delivery[]>('calendar_invitation_deliveries',{
      method:'POST',headers:{Prefer:'return=representation'},
      body:JSON.stringify({attendee_id:attendeeId,event_revision:event.revision,message_kind:kind,status:'pending'}),
    }))[0]
    if(!record) throw Error('Could not create the delivery record.')
    const locked=await adminPropertyRequest<Delivery[]>(`calendar_invitation_deliveries?id=eq.${record.id}&status=in.(pending,failed)&resend_message_id=is.null`,{
      method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({status:'sending',error_code:null}),
    })
    if(locked.length!==1) throw Error('This delivery is already in progress.')
    const message=calendarInvitationMessage(event,user.email,kind as 'invitation'|'update'|'cancellation')
    const ics=calendarIcs(event,event.id,user.email,kind as 'invitation'|'update'|'cancellation',recipient)
    const key=`calendar:${attendeeId}:${event.revision}:${kind}`
    try {
      const messageId=await sendResendEmail(key,[recipient],message.subject,message.body,true,[{
        filename: 'halcyon-appointment.ics',
        content: Buffer.from(ics, 'utf8').toString('base64'),
        content_type: 'text/calendar; charset=UTF-8',
      }],sender,user.email,true)
      await adminPropertyRequest(`calendar_invitation_deliveries?id=eq.${record.id}&status=eq.sending`,{
        method:'PATCH',body:JSON.stringify({status:'sent',resend_message_id:messageId,sent_at:new Date().toISOString()}),
      })
    } catch (error) {
      const rejected=error instanceof ResendRejectedError && error.status>=400 && error.status<500 && error.status!==409
      await adminPropertyRequest(`calendar_invitation_deliveries?id=eq.${record.id}&status=eq.sending`,{
        method:'PATCH',body:JSON.stringify({status:rejected?'failed':'sending',error_code:rejected?'provider_rejected':'delivery_unconfirmed'}),
      }).catch(()=>{})
      throw Error(rejected?'Resend rejected the message. Review the configuration, then retry.':'Delivery outcome is uncertain. Check Resend before trying again.')
    }
  } catch (error) {
    redirect(`/dashboard/calendar?error=${encodeURIComponent(error instanceof Error?error.message:'Could not send calendar email.')}`)
  }
  revalidatePath('/dashboard/calendar')
  redirect('/dashboard/calendar?sent=1')
}
