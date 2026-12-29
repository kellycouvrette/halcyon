import Link from 'next/link'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { getDashboardAccessContext } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
import { CalendarAttendeePicker } from '@/components/calendar-attendee-picker'
import { CalendarViewSelect } from '@/components/calendar-view-select'
import { addCalendarFooter } from '@/lib/resend-email'
import { calendarInvitationMessage } from '@/lib/calendar-email'
import { acknowledgeCalendarCancellation, cancelCalendarEvent, respondCalendarInvitation, saveCalendarEvent, sendCalendarInvitations, sendExternalCalendarInvitation } from './actions'

type Event = {id:string;organizer_id:string;title:string;description:string|null;location:string|null;category:string;all_day:boolean;starts_at:string|null;ends_at:string|null;start_date:string|null;end_date:string|null;status:string;revision:number;property_id:string|null;contact_id:string|null}
type Attendee = {id:string;event_id:string;user_id:string|null;contact_id:string|null;external_email:string|null;mode:string;response_status:string;removed_at:string|null;cancellation_seen_at:string|null}
type Delivery = {attendee_id:string;event_revision:number;message_kind:string;status:string;resend_message_id:string|null;error_code:string|null}
type Member = {user_id:string;email:string;role:string}
type PropertyChoice = {id:string;street_address:string;city:string}
type ContactChoice = {id:string;first_name:string;last_name:string;email:string|null;unsubscribed:boolean;suppressed:boolean}
type CalendarFormDefaults = Partial<Record<'title'|'category'|'starts_at'|'ends_at'|'start_date'|'end_date'|'location'|'description'|'property_id'|'contact_id'|'all_day'|'field', string>>
const zone = 'America/Los_Angeles'
const categories = [['client_meeting','Client meeting'],['property_showing','Property showing'],['open_house','Open house'],['property_inspection','Property inspection'],['maintenance_appointment','Maintenance appointment'],['closing','Closing'],['lease_related','Lease-related event'],['office_meeting','Office meeting'],['personal_reminder','Personal reminder'],['other','Other']]
const dateKey = (value:string) => new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value))
const day = (date:Date) => date.toISOString().slice(0,10)
const move = (date:string,n:number) => day(new Date(Date.parse(`${date}T12:00:00Z`) + n*86400000))
const label = (date:string) => new Intl.DateTimeFormat('en-US',{month:'2-digit',day:'2-digit',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`))
const pacificInput = (value:string|null) => value ? new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value)).replace(' ','T') : ''
const formatTime = (value:string|null) => value ? new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'}).format(new Date(value)) : ''
const eventDay = (event:Event) => event.all_day ? event.start_date! : dateKey(event.starts_at!)
const finalTimedDay = (event:Event) => dateKey(new Date(Date.parse(event.ends_at!)-1).toISOString())
const eventCoversDay = (event:Event, date:string) => event.all_day
  ? event.start_date! <= date && event.end_date! > date
  : dateKey(event.starts_at!) <= date && finalTimedDay(event) >= date
const overlaps = (event:Event,start:string,end:string) => event.all_day
  ? event.start_date! < end && event.end_date! > start
  : finalTimedDay(event) >= start && dateKey(event.starts_at!) < end

function EventForm({event, members, canAssign, assignedIds, invitedIds, externalInvitees=[], properties, contacts, defaults={}}:{event?:Event;members:Member[];canAssign:boolean;assignedIds?:string[];invitedIds?:string[];externalInvitees?:Attendee[];properties:PropertyChoice[];contacts:ContactChoice[];defaults?:CalendarFormDefaults}) {
  const today = dateKey(new Date().toISOString())
  const value = (name: keyof CalendarFormDefaults, fallback='') => defaults[name] ?? fallback
  const errorClass = (name: string) => defaults.field === name ? 'field-error' : undefined
  return <form action={saveCalendarEvent} className="calendar-form">
    {event && <input type="hidden" name="id" value={event.id}/>}
    <label>Event title<input className={errorClass('title')} name="title" required maxLength={200} defaultValue={value('title',event?.title||'')}/></label>
    <label>Category<select name="category" defaultValue={value('category',event?.category||'other')}>{categories.map(([value,text])=><option value={value} key={value}>{text}</option>)}</select></label>
    <label><input type="checkbox" name="all_day" defaultChecked={defaults.all_day === 'on' || (defaults.all_day === undefined && event?.all_day)}/> All-day event (use the dates below)</label>
    <div className="calendar-form-grid"><label>Starts (Pacific)<input className={errorClass('starts_at')} type="datetime-local" name="starts_at" defaultValue={value('starts_at',pacificInput(event?.starts_at||null))}/></label><label>Ends (Pacific)<input className={errorClass('ends_at')} type="datetime-local" name="ends_at" defaultValue={value('ends_at',pacificInput(event?.ends_at||null))}/></label></div>
    <div className="calendar-form-grid"><label>All-day start date<input className={errorClass('start_date')} type="date" name="start_date" defaultValue={value('start_date',event?.start_date||today)}/></label><label>All-day final date<input className={errorClass('end_date')} type="date" name="end_date" defaultValue={value('end_date',event?.end_date?move(event.end_date,-1):today)}/></label></div>
    <label>Location<input className={errorClass('location')} name="location" maxLength={500} defaultValue={value('location',event?.location||'')}/></label>
    <label>Description<textarea className={errorClass('description')} name="description" maxLength={5000} rows={3} defaultValue={value('description',event?.description||'')}/></label>
    <div className="calendar-form-grid"><label>Related property (optional)<select name="property_id" defaultValue={value('property_id',event?.property_id||'')}><option value="">None</option>{properties.map(property=><option key={property.id} value={property.id}>{property.street_address}, {property.city}</option>)}</select></label><label>Related CRM contact (does not invite them)<select name="contact_id" defaultValue={value('contact_id',event?.contact_id||'')}><option value="">None</option>{contacts.map(contact=><option key={contact.id} value={contact.id}>{contact.first_name} {contact.last_name}</option>)}</select></label></div>
    {canAssign&&<fieldset><legend>Directly assign dashboard users</legend>{event&&<input type="hidden" name="manage_assignees" value="1"/>}<p className="calendar-form-hint">Assigned users see the event immediately; no invitation or email is sent.</p><CalendarAttendeePicker name="assignee_id" options={members.map(member=>({id:member.user_id,label:member.email}))} initial={assignedIds}/></fieldset>}
    <fieldset><legend>Invite dashboard users</legend>{event&&<input type="hidden" name="manage_invitees" value="1"/>}<p className="calendar-form-hint">Invitees receive an invitation in their dashboard and an optional .ics email after you confirm sending. The event appears on their calendar after they accept.</p><CalendarAttendeePicker name="invitee_id" options={members.map(member=>({id:member.user_id,label:member.email}))} initial={invitedIds}/></fieldset>
    <fieldset><legend>External attendees</legend>{event&&<input type="hidden" name="manage_external" value="1"/>}<p className="calendar-form-hint">External attendees receive an optional .ics email after you confirm sending. Calendar emails remain restricted to the configured test recipient.</p><CalendarAttendeePicker name="external_contact_id" options={contacts.filter(contact=>contact.email).map(contact=>({id:contact.id,label:`${contact.first_name} ${contact.last_name} (${contact.email})${contact.unsubscribed||contact.suppressed?' — sending blocked':''}`}))} initial={externalInvitees.map(attendee=>attendee.contact_id).filter((id):id is string=>Boolean(id))}/><label>Other email addresses (one per line)<textarea name="external_emails" rows={3} defaultValue={externalInvitees.filter(attendee=>!attendee.contact_id).map(attendee=>attendee.external_email).join('\n')}/></label></fieldset>
    <button className="property-button" type="submit">{event?'Save changes':'Create event'}</button>
  </form>
}

function ExternalAttendees({event,attendees,deliveries,organizerEmail}:{event:Event;attendees:Attendee[];deliveries:Delivery[];organizerEmail:string}) {
  const external=attendees.filter(attendee=>attendee.event_id===event.id&&attendee.external_email)
  if(!external.length) return null
  return <section className="calendar-external"><h4>External attendees</h4>{external.map(attendee=>{
    const history=deliveries.filter(delivery=>delivery.attendee_id===attendee.id)
    const invited=history.some(delivery=>delivery.message_kind==='invitation'&&delivery.status==='sent')
    const canceled=history.some(delivery=>delivery.message_kind==='cancellation'&&delivery.status==='sent')
    const currentSent=history.some(delivery=>delivery.event_revision===event.revision&&delivery.status==='sent')
    const kind: 'invitation'|'update'|'cancellation'|null = (event.status==='canceled'||attendee.removed_at)
      ? invited&&!canceled?'cancellation':null
      : !invited?(attendee.response_status==='declined'?null:'invitation'):!currentSent?'update':null
    const message=kind?calendarInvitationMessage(event,organizerEmail,kind):null
    const last=history.at(-1)
    return <div className="calendar-external-person" key={attendee.id}>
      <strong>{attendee.external_email}</strong><span>Response: {attendee.response_status}{attendee.removed_at?' · removed':''}</span>
      <span>Delivery: {last?.status||'not sent'}{last?.error_code?` (${last.error_code})`:''}</span>
      {attendee.response_status==='pending'&&!attendee.removed_at&&event.status==='active'&&<p className="calendar-form-hint">The attendee can accept or decline using the buttons in the email.</p>}
      {kind&&message&&<details><summary>Preview and send {kind}</summary><p><strong>Subject:</strong> {message.subject}</p><iframe className="email-preview" title={`Preview ${kind} for ${attendee.external_email}`} srcDoc={addCalendarFooter(message.body)} sandbox=""/><form action={sendExternalCalendarInvitation}><input type="hidden" name="attendee_id" value={attendee.id}/><input type="hidden" name="kind" value={kind}/><input type="hidden" name="event_revision" value={event.revision}/><label><input type="checkbox" name="confirm_delivery" value="yes" required/> I confirm this {kind} should be emailed to {attendee.external_email}.</label><button className="property-button" type="submit">Send {kind} through Resend</button></form></details>}
      {last?.status==='sending'&&<p>Delivery may be in progress or unconfirmed. Check Resend activity before trying again.</p>}
    </div>
  })}</section>
}

function EventPopup({event,summaryClass,members,attendees,deliveries,properties,contacts,selfId,canOversee,selfEmail}:{event:Event;summaryClass:string;members:Member[];attendees:Attendee[];deliveries:Delivery[];properties:PropertyChoice[];contacts:ContactChoice[];selfId:string;canOversee:boolean;selfEmail:string}) {
  return <details className="calendar-event-popup">
    <summary className={summaryClass}><strong>{event.all_day?'All day':formatTime(event.starts_at)}</strong><span>{event.title}</span></summary>
    <div className="calendar-event-dialog"><h3>{event.title}</h3><p>{label(eventDay(event))} · {event.all_day?'All day':`${formatTime(event.starts_at)}–${formatTime(event.ends_at)}`} · {categories.find(item=>item[0]===event.category)?.[1]||'Other'}</p>{event.location&&<p>{event.location}</p>}{event.description&&<p>{event.description}</p>}<p>Organizer: {members.find(member=>member.user_id===event.organizer_id)?.email||'Halcyon user'}</p><p>Dashboard attendees: {attendees.filter(attendee=>attendee.event_id===event.id&&attendee.user_id&&!attendee.removed_at).map(attendee=>`${members.find(member=>member.user_id===attendee.user_id)?.email||'Halcyon user'} (${attendee.response_status})`).join(', ')||'None'}</p>{event.organizer_id===selfId&&<><details><summary>Edit event</summary><EventForm event={event} members={members.filter(member=>member.user_id!==selfId)} canAssign={canOversee} assignedIds={attendees.filter(attendee=>attendee.event_id===event.id&&!attendee.removed_at&&attendee.mode==='assigned').map(attendee=>attendee.user_id!).filter(Boolean)} invitedIds={attendees.filter(attendee=>attendee.event_id===event.id&&!attendee.removed_at&&attendee.mode==='invited'&&attendee.user_id).map(attendee=>attendee.user_id!)} externalInvitees={attendees.filter(attendee=>attendee.event_id===event.id&&attendee.external_email&&!attendee.removed_at)} properties={properties} contacts={contacts}/></details><form action={cancelCalendarEvent}><input type="hidden" name="id" value={event.id}/><button type="submit" className="property-button">Cancel event</button></form><ExternalAttendees event={event} attendees={attendees} deliveries={deliveries} organizerEmail={selfEmail}/></>}</div>
  </details>
}

export default async function CalendarPage({searchParams}:{searchParams:Promise<{view?:string;date?:string;calendar?:string;business?:string;error?:string;saved?:string;canceled?:string;send_event?:string;sent?:string;create?:string;field?:string;title?:string;category?:string;starts_at?:string;ends_at?:string;start_date?:string;end_date?:string;location?:string;description?:string;property_id?:string;contact_id?:string;all_day?:string}>}) {
  const context = await getDashboardAccessContext()
  if (!context) redirect('/dashboard')
  const params = await searchParams
  const members = await propertyRequest<Member[]>('dashboard_users?is_active=eq.true&select=user_id,email,role&order=email.asc')
  const self = members.find(member=>member.user_id===context.user.id)
  if (!self) redirect('/dashboard')
  const canOversee = self.role==='owner'||self.role==='admin'
  const permitted = members.filter(member=>member.user_id===self.user_id||canOversee&&member.role!=='owner')
  const selected = permitted.find(member=>member.user_id===params.calendar)?.user_id||self.user_id
  const userAgent = (await headers()).get('user-agent') || ''
  const defaultView = /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) ? 'three-day' : 'month'
  const view = ['month','week','three-day','agenda'].includes(params.view||'')?params.view!:defaultView
  const today = dateKey(new Date().toISOString())
  const anchor = params.date&&/^\d{4}-\d{2}-\d{2}$/.test(params.date)&&!Number.isNaN(Date.parse(params.date))?params.date:today
  const first = view==='month'?`${anchor.slice(0,7)}-01`:view==='week'?move(anchor,-new Date(`${anchor}T12:00:00Z`).getUTCDay()):anchor
  const start = view==='month'?move(first,-new Date(`${first}T12:00:00Z`).getUTCDay()):first
  const end = view==='month'?move(start,42):view==='week'?move(start,7):view==='three-day'?move(start,3):move(start,30)
  const [allEvents, canceledEvents, attendees, deliveries] = await Promise.all([
    propertyRequest<Event[]>('calendar_events?status=eq.active&select=id,organizer_id,title,description,location,category,all_day,starts_at,ends_at,start_date,end_date,status,revision,property_id,contact_id&order=created_at.desc&limit=500'),
    propertyRequest<Event[]>('calendar_events?status=eq.canceled&select=id,organizer_id,title,description,location,category,all_day,starts_at,ends_at,start_date,end_date,status,revision,property_id,contact_id&order=canceled_at.desc&limit=500'),
    propertyRequest<Attendee[]>('calendar_attendees?select=id,event_id,user_id,contact_id,external_email,mode,response_status,removed_at,cancellation_seen_at&limit=1000'),
    propertyRequest<Delivery[]>('calendar_invitation_deliveries?select=attendee_id,event_revision,message_kind,status,resend_message_id,error_code&order=created_at.asc&limit=1000'),
  ])
  const [properties, contacts] = await Promise.all([
    propertyRequest<PropertyChoice[]>('properties?select=id,street_address,city&order=street_address.asc&limit=500'),
    propertyRequest<ContactChoice[]>('contacts?archived_at=is.null&select=id,first_name,last_name,email,unsubscribed,suppressed&order=last_name.asc&limit=500'),
  ])
  const events = allEvents.filter(event=>overlaps(event,start,end)&&(
    event.organizer_id===selected||attendees.some(attendee=>attendee.event_id===event.id&&attendee.user_id===selected&&!attendee.removed_at&&['accepted','assigned'].includes(attendee.response_status))
  )).sort((a,b)=>eventDay(a).localeCompare(eventDay(b))||(a.starts_at||'').localeCompare(b.starts_at||''))
  const sendEvent = params.send_event ? allEvents.find(event=>event.id===params.send_event&&event.organizer_id===self.user_id&&event.status==='active') : null
  const pendingRows = attendees.filter(attendee=>attendee.user_id===self.user_id&&attendee.mode==='invited'&&attendee.response_status==='pending'&&!attendee.removed_at)
  const missingPendingIds = [...new Set(pendingRows.map(attendee=>attendee.event_id).filter(id=>!allEvents.some(event=>event.id===id)))]
  const additionalPendingEvents = missingPendingIds.length ? await propertyRequest<Event[]>(
    `calendar_events?id=in.(${missingPendingIds.join(',')})&status=eq.active&select=id,organizer_id,title,description,location,category,all_day,starts_at,ends_at,start_date,end_date,status,revision,property_id,contact_id`,
  ) : []
  const pendingInvitations = pendingRows
    .map(attendee=>({attendee,event:[...allEvents,...additionalPendingEvents].find(event=>event.id===attendee.event_id)}))
    .filter((item):item is {attendee:Attendee;event:Event}=>Boolean(item.event))
  const cancellationNotices = attendees.filter(attendee=>attendee.user_id===self.user_id&&!attendee.cancellation_seen_at&&(attendee.removed_at||canceledEvents.some(event=>event.id===attendee.event_id)))
    .map(attendee=>({attendee,event:allEvents.find(event=>event.id===attendee.event_id)||canceledEvents.find(event=>event.id===attendee.event_id)}))
    .filter((item):item is {attendee:Attendee;event:Event}=>Boolean(item.event))
  const mine = selected===self.user_id
  const canAssign = mine&&canOversee
  const businessItems:{key:string;date:string;title:string;href:string}[]=[]
  if(params.business==='1') {
    const [propertyEvents,contacts,milestones,reminders]=await Promise.all([
      propertyRequest<{id:string;property_id:string;title:string;starts_at:string}[]>(`property_events?starts_at=gte.${start}T00:00:00Z&starts_at=lt.${end}T23:59:59Z&select=id,property_id,title,starts_at&limit=300`),
      propertyRequest<{id:string;first_name:string;last_name:string;birthday:string|null;home_purchase_anniversary:string|null}[]>('contacts?archived_at=is.null&select=id,first_name,last_name,birthday,home_purchase_anniversary&limit=500'),
      propertyRequest<{id:string;contact_id:string;milestone_type:string;milestone_date:string}[]>('contact_milestones?select=id,contact_id,milestone_type,milestone_date&limit=500'),
      propertyRequest<{id:string;title:string;due_at:string;reminder_type:string}[]>(`crm_reminders?reminder_type=in.(follow_up,holiday,review_request)&due_at=gte.${start}T00:00:00Z&due_at=lt.${end}T23:59:59Z&select=id,title,due_at,reminder_type&limit=300`),
    ])
    for(const event of propertyEvents){const date=dateKey(event.starts_at);if(date>=start&&date<end)businessItems.push({key:`property:${event.id}`,date,title:event.title,href:`/dashboard/properties/${event.property_id}`})}
    for(const contact of contacts){for(const [value,prefix] of [[contact.birthday,'Birthday'],[contact.home_purchase_anniversary,'Home purchase anniversary']] as const){if(!value)continue;for(const year of [Number(start.slice(0,4)),Number(end.slice(0,4))]){const date=`${year}-${value.slice(5)}`;if(date>=start&&date<end)businessItems.push({key:`contact:${contact.id}:${prefix}:${year}`,date,title:`${prefix}: ${contact.first_name} ${contact.last_name}`,href:'/dashboard/contacts'})}}}
    for(const milestone of milestones)if(milestone.milestone_date>=start&&milestone.milestone_date<end)businessItems.push({key:`milestone:${milestone.id}`,date:milestone.milestone_date,title:milestone.milestone_type.replaceAll('_',' '),href:'/dashboard/contacts'})
    for(const reminder of reminders){const date=dateKey(reminder.due_at);if(date>=start&&date<end)businessItems.push({key:`reminder:${reminder.id}`,date,title:reminder.title,href:'/dashboard'})}
    businessItems.sort((a,b)=>a.date.localeCompare(b.date))
  }
  const link=(date:string,otherView=view,calendar=selected)=>`/dashboard/calendar?view=${otherView}&date=${date}&calendar=${calendar}${params.business==='1'?'&business=1':''}`
  const previous=view==='month'?move(first,-1):move(start,view==='week'?-7:view==='three-day'?-3:-30)
  const next=view==='month'?move(end,0):move(start,view==='week'?7:view==='three-day'?3:30)
const eventStartsOn=(event:Event,date:string)=>eventDay(event)===date||(eventDay(event)<start&&date===start)
  const businessOn=(date:string)=>businessItems.filter(item=>item.date===date)
  return <section className="property-workspace calendar-workspace">
    <div className="property-heading"><div><p className="dashboard-eyebrow">HALCYON CALENDAR</p><h1>{mine?'My Calendar':`Calendar: ${permitted.find(member=>member.user_id===selected)?.email}`}</h1><p>Times are shown in Pacific time. Owners and administrators can view team schedules they are authorized to oversee, including personal events.</p></div></div>
    {params.error&&<p className="property-message property-error">{params.error}</p>}{params.saved&&<p className="property-message">Event saved.</p>}{params.canceled&&<p className="property-message">Event canceled.</p>}{params.sent&&<p className="property-message">Invitation emails sent.</p>}{sendEvent&&<section className="calendar-send-confirmation"><h2>Send invitation emails?</h2><p>This event has invitees who can receive a calendar email with the appointment details and .ics file.</p><form action={sendCalendarInvitations}><input type="hidden" name="event_id" value={sendEvent.id}/><button className="property-button" type="submit">Send emails now</button><Link href="/dashboard/calendar">Cancel</Link></form></section>}
    <section className="property-record-section" id="invitations"><h2>Event invitations</h2>{pendingInvitations.length?pendingInvitations.map(({attendee,event})=><article className="calendar-invitation" key={attendee.id}><div><strong>{event.title}</strong><p>{label(eventDay(event))}{event.all_day?' (all day)':` at ${formatTime(event.starts_at)}`} · {event.location||'Location not specified'}</p><p>From {members.find(member=>member.user_id===event.organizer_id)?.email||'Halcyon user'}</p>{event.description&&<p>{event.description}</p>}</div><div className="calendar-response-actions">{(['accepted','declined'] as const).map(response=><form action={respondCalendarInvitation} key={response}><input type="hidden" name="attendee_id" value={attendee.id}/><input type="hidden" name="response" value={response}/><button className="property-button" type="submit">{response==='accepted'?'Accept':'Decline'}</button></form>)}</div></article>):<p>No event invitations.</p>}</section>
    {cancellationNotices.length>0&&<section className="property-record-section" id="calendar-notices"><h2>Schedule changes</h2>{cancellationNotices.map(({attendee,event})=><article className="calendar-invitation" key={attendee.id}><div><strong>{event.title}</strong><p>{event.status==='canceled'?'This event was canceled.':'You were removed from this event.'}</p></div><form action={acknowledgeCalendarCancellation}><input type="hidden" name="attendee_id" value={attendee.id}/><button type="submit">Dismiss notice</button></form></article>)}</section>}    <div className="calendar-toolbar"><Link href={link(today)}>Today</Link><Link href={link(previous)} aria-label="Previous period">←</Link><strong>{label(start)} – {label(move(end,-1))}</strong><Link href={link(next)} aria-label="Next period">→</Link><form className="calendar-view-select" method="get"><input type="hidden" name="date" value={anchor}/><input type="hidden" name="calendar" value={selected}/>{params.business==='1'&&<input type="hidden" name="business" value="1"/>}<label>View<select name="view" defaultValue={view}><option value="month">Month</option><option value="week">Week</option><option value="three-day">3 days</option><option value="agenda">Agenda</option></select></label><button type="submit">Go</button></form></div>
    <div className="calendar-view-control"><CalendarViewSelect view={view as 'month'|'week'|'three-day'|'agenda'} date={anchor} calendar={selected} business={params.business==='1'}/></div>
    {canOversee&&<div className="calendar-users"><span>View:</span>{permitted.map(member=><Link key={member.user_id} className={selected===member.user_id?'is-current':''} href={link(anchor,view,member.user_id)}>{member.user_id===self.user_id?'My Calendar':member.email}</Link>)}</div>}
    <div className="calendar-users"><span>Business &amp; CRM overlay:</span><Link href={`/dashboard/calendar?view=${view}&date=${anchor}&calendar=${selected}&business=${params.business==='1'?'0':'1'}`}>{params.business==='1'?'On · Hide':'Off · Show'}</Link></div>
    {mine&&<details className="property-record-section" open={Boolean(params.create||params.error)}><summary>Create event</summary><EventForm defaults={params.create||params.error?{title:params.title,category:params.category,starts_at:params.starts_at,ends_at:params.ends_at,start_date:params.start_date,end_date:params.end_date,location:params.location,description:params.description,property_id:params.property_id,contact_id:params.contact_id,all_day:params.all_day,field:params.field}:undefined} members={members.filter(member=>member.user_id!==self.user_id)} canAssign={canAssign} properties={properties} contacts={contacts}/></details>}
    {view==='month'?<div className="calendar-grid">{Array.from({length:42},(_,index)=>{const date=move(start,index);const items=events.filter(event=>eventCoversDay(event,date)&&eventStartsOn(event,date));return <div className="calendar-day" key={date}><Link href={link(date,'agenda')}>{date.slice(8)}</Link>{items.map(event=><EventPopup key={event.id} event={event} summaryClass="calendar-chip" members={members} attendees={attendees} deliveries={deliveries} properties={properties} contacts={contacts} selfId={self.user_id} canOversee={canOversee} selfEmail={self.email}/>)}{businessOn(date).map(item=><Link className="calendar-business-chip" href={item.href} key={item.key}>{item.title}</Link>)}</div>})}</div>:view==='week'||view==='three-day'?<div className={`calendar-week-grid ${view==='week'?'calendar-week-seven':'calendar-week-three'}`}>{Array.from({length:view==='week'?7:3},(_,index)=>{const date=move(start,index);const items=events.filter(event=>eventCoversDay(event,date)&&eventStartsOn(event,date));return <div className="calendar-week-column" key={date}><Link href={link(date,'agenda')}><strong>{new Intl.DateTimeFormat('en-US',{weekday:'short'}).format(new Date(`${date}T12:00:00Z`))}</strong><span>{date.slice(5)}</span></Link><div>{items.map(event=><EventPopup key={event.id} event={event} summaryClass="calendar-week-event" members={members} attendees={attendees} deliveries={deliveries} properties={properties} contacts={contacts} selfId={self.user_id} canOversee={canOversee} selfEmail={self.email}/>)}{businessOn(date).map(item=><Link className="calendar-business-chip" href={item.href} key={item.key}>{item.title}</Link>)}</div></div>})}</div>:<div className="calendar-agenda">{events.length?events.map(event=><EventPopup key={event.id} event={event} summaryClass="calendar-agenda-item" members={members} attendees={attendees} deliveries={deliveries} properties={properties} contacts={contacts} selfId={self.user_id} canOversee={canOversee} selfEmail={self.email}/>):<p>No events in this period.</p>}</div>}
    <h2>Event details</h2><div className="calendar-detail-list">{events.map(event=><article className="property-record-section" id={`event-${event.id}`} key={event.id}><h3>{event.title}</h3><p>{label(eventDay(event))} · {event.all_day?'All day':`${formatTime(event.starts_at)}–${formatTime(event.ends_at)}`} · {categories.find(item=>item[0]===event.category)?.[1]||'Other'}</p>{event.location&&<p>{event.location}</p>}{event.description&&<p>{event.description}</p>}<p>Organizer: {members.find(member=>member.user_id===event.organizer_id)?.email||'Halcyon user'}</p><p>Dashboard attendees: {attendees.filter(attendee=>attendee.event_id===event.id&&attendee.user_id&&!attendee.removed_at).map(attendee=>`${members.find(member=>member.user_id===attendee.user_id)?.email||'Halcyon user'} (${attendee.response_status})`).join(', ')||'None'}</p>{event.organizer_id===self.user_id&&<><details><summary>Edit event</summary><EventForm event={event} members={members.filter(member=>member.user_id!==self.user_id)} canAssign={canOversee} assignedIds={attendees.filter(attendee=>attendee.event_id===event.id&&!attendee.removed_at&&attendee.mode==='assigned').map(attendee=>attendee.user_id!).filter(Boolean)} invitedIds={attendees.filter(attendee=>attendee.event_id===event.id&&!attendee.removed_at&&attendee.mode==='invited'&&attendee.user_id).map(attendee=>attendee.user_id!)} externalInvitees={attendees.filter(attendee=>attendee.event_id===event.id&&attendee.external_email&&!attendee.removed_at)} properties={properties} contacts={contacts}/></details><form action={cancelCalendarEvent}><input type="hidden" name="id" value={event.id}/><button type="submit" className="property-button">Cancel event</button></form><ExternalAttendees event={event} attendees={attendees} deliveries={deliveries} organizerEmail={self.email}/></>}</article>)}</div>
    {canceledEvents.filter(event=>event.organizer_id===self.user_id&&attendees.some(attendee=>attendee.event_id===event.id&&attendee.external_email)).map(event=><section className="property-record-section" key={event.id}><h2>Canceled: {event.title}</h2><p>External cancellation emails require a separate, confirmed send.</p><ExternalAttendees event={event} attendees={attendees} deliveries={deliveries} organizerEmail={self.email}/></section>)}    {params.business==='1'&&<section className="property-record-section"><h2>Business &amp; CRM</h2><p>Derived from property and CRM records; edit them at their source.</p><div className="calendar-agenda">{businessItems.length?businessItems.map(item=><Link className="calendar-agenda-item" key={item.key} href={item.href}><strong>{label(item.date)}</strong><span>{item.title}</span></Link>):<p>No business events in this period.</p>}</div></section>}
  </section>
}
