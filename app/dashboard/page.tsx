import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  FileText,
  LayoutDashboard,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Settings2,
  Sparkles,
  Star,
  UsersRound,
} from 'lucide-react'
import { login, requestPasswordRecovery } from './actions'
import { getDashboardAccessContext, hasDashboardSession, isDashboardLoginConfigured } from '@/lib/dashboard-auth'
import { propertyRequest } from '@/lib/dashboard-properties'
import { acknowledgeCalendarCancellation, respondCalendarInvitation } from './calendar/actions'
import { DashboardProfileMenu } from '@/components/dashboard-profile-menu'

const navigation = [
  { label: 'Today', icon: LayoutDashboard, active: true },
  { label: 'Calendar', icon: CalendarDays, href: '/dashboard/calendar' },
  { label: 'Properties', icon: Building2, href: '/dashboard/properties' },
  { label: 'CRM & Contacts', icon: UsersRound, href: '/dashboard/contacts' },
  { label: 'Marketing Studio', icon: Sparkles, href: '/dashboard/marketing' },
  { label: 'Email drafts', icon: FileText, href: '/dashboard/email' },
  { label: 'Documents', icon: FileText },
  { label: 'Blog and SEO', icon: MapPin, href: '/dashboard/blog' },
  { label: 'Reviews', icon: Star, href: '/dashboard/reviews' },
  { label: 'Tasks & Approvals', icon: CheckCheck },
  { label: 'Settings', icon: Settings2 },
]

const overview = [
  { label: 'Properties', icon: Building2 },
  { label: 'Approvals', icon: CheckCheck },
  { label: 'Follow-ups', icon: CalendarDays },
]

const modules = [
  { title: 'Properties', detail: 'Keep listing details in one place.', icon: Building2, href: '/dashboard/properties' },
  { title: 'CRM & Contacts', detail: 'Organize relationships and follow-ups.', icon: UsersRound },
  { title: 'Marketing Studio', detail: 'Prepare branded property materials.', icon: Sparkles },
  { title: 'Documents', detail: 'Create flyers and tri-fold drafts.', icon: FileText },
  { title: 'Blog and SEO', detail: 'Create and manage public Living Halcyon posts.', icon: MapPin, href: '/dashboard/blog' },
  { title: 'Reviews', detail: 'Review feedback and response drafts.', icon: Star },
  { title: 'Tasks & Approvals', detail: 'Keep pending decisions together.', icon: CheckCheck },
  { title: 'Settings', detail: 'Workspace preferences and connections.', icon: Settings2 },
]

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; showResolved?: string; recovery?: string; reset?: string }>
}) {
  const [sessionValid, params] = await Promise.all([hasDashboardSession(), searchParams])

  if (!sessionValid) {
    const loginConfigured = isDashboardLoginConfigured()
    const loginError = params.error === 'invalid'

    return (
      <section className="dashboard-login-screen" aria-labelledby="dashboard-login-title">
        <div className="dashboard-login-card">
          <div className="dashboard-login-brand">
            <Image src="/er-logo.png" alt="Halcyon Real Estate" width={116} height={48} priority />
            <span>HALCYON REAL ESTATE</span>
          </div>
          <p className="dashboard-login-eyebrow">PRIVATE WORKSPACE</p>
          <h1 id="dashboard-login-title">Welcome back.</h1>
          <p className="dashboard-login-intro">Sign in to continue to your Halcyon workspace.</p>

          {loginConfigured ? (
            <>
            {params.reset === 'complete' && <p className="dashboard-login-setup" role="status">Your password has been updated. Sign in with the new password.</p>}
            <form action={login} className="dashboard-login-form">
              <label htmlFor="dashboard-email">Email</label>
              <input
                id="dashboard-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                required
              />

              <label htmlFor="dashboard-password">Password</label>
              <input
                id="dashboard-password"
                name="password"
                type="password"
                autoComplete="current-password"
                maxLength={1024}
                required
              />

              {(loginError || params.error === 'setup') && (
                <p className="dashboard-login-error" role="alert">
                  {params.error === 'setup' ? 'Sign-in is temporarily unavailable. Please try again.' : 'That email or password didn\'t match, or this account is not approved.'}
                </p>
              )}

              <button className="dashboard-login-submit" type="submit">
                Sign in <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
            <form action={requestPasswordRecovery} className="dashboard-login-recovery">
              <label htmlFor="recovery-email">Forgot your password?</label>
              <input id="recovery-email" name="email" type="email" autoComplete="email" placeholder="Enter your account email" required />
              <button type="submit">Email a password reset link</button>
              {params.recovery === 'sent' && <p role="status">If that account is approved, a reset link will be sent.</p>}
            </form>
            </>
          ) : (
            <p className="dashboard-login-setup" role="status">
              Sign-in is not set up yet. Please contact your administrator.
            </p>
          )}

          <p className="dashboard-login-foot">Authorized Halcyon account holders only</p>
        </div>
      </section>
    )
  }

  const showResolved = params.showResolved === '1'
  const reminderStatusFilter = showResolved ? 'status=in.(pending,snoozed,completed,dismissed)' : 'status=in.(pending,snoozed)'
  const reminderRows = await propertyRequest<{id:string;reminder_type:string;title:string;due_at:string;status:string;email_draft_id:string|null}[]>('crm_reminders?' + reminderStatusFilter + '&select=id,reminder_type,title,due_at,status,email_draft_id&order=due_at.asc&limit=20').catch(() => [])
  const pendingDrafts = await propertyRequest<{id:string;subject:string;recipients:string[];created_at:string}[]>('email_drafts?status=eq.draft&select=id,subject,recipients,created_at&order=created_at.asc&limit=30').catch(() => [])
  const reminderDraftIds = [...new Set(reminderRows.map(reminder => reminder.email_draft_id).filter((id): id is string => Boolean(id)))]
  const linkedDraftStatuses = reminderDraftIds.length
    ? await propertyRequest<{id:string;status:string}[]>(`email_drafts?id=in.(${reminderDraftIds.join(',')})&select=id,status`).catch(() => [])
    : []
  const draftStatusById = new Map(linkedDraftStatuses.map(draft => [draft.id, draft.status]))
  const reminders = reminderRows.map(reminder => {
    const draftStatus = reminder.email_draft_id ? draftStatusById.get(reminder.email_draft_id) : undefined
    return draftStatus === 'sent' ? { ...reminder, status: 'completed' } : draftStatus === 'cancelled' ? { ...reminder, status: 'dismissed' } : reminder
  }).filter(reminder => showResolved || reminder.status === 'pending' || reminder.status === 'snoozed')
  const activeProperties = await propertyRequest<{id:string}[]>('properties?status=eq.active&archived_at=is.null&select=id').catch(() => [])
  const dueFollowUps = await propertyRequest<{id:string}[]>(`crm_reminders?reminder_type=eq.follow_up&status=in.(pending,snoozed)&due_at=lte.${new Date().toISOString()}&select=id`).catch(() => [])
  const draftIds = pendingDrafts.map(draft => draft.id)
  const linkedReminders = draftIds.length
    ? await propertyRequest<{email_draft_id:string;title:string;reminder_type:string;contact_id:string|null}[]>(`crm_reminders?email_draft_id=in.(${draftIds.join(',')})&select=email_draft_id,title,reminder_type,contact_id`).catch(() => [])
    : []
  const contactIds = [...new Set(linkedReminders.map(reminder => reminder.contact_id).filter((id): id is string => Boolean(id)))]
  const linkedContacts = contactIds.length
    ? await propertyRequest<{id:string;first_name:string;last_name:string;preferred_name:string|null}[]>(`contacts?id=in.(${contactIds.join(',')})&select=id,first_name,last_name,preferred_name`).catch(() => [])
    : []
  const reminderByDraft = new Map(linkedReminders.map(reminder => [reminder.email_draft_id, reminder]))
  const contactById = new Map(linkedContacts.map(contact => [contact.id, contact]))
  const approvalItems = pendingDrafts.map(draft => {
    const reminder = reminderByDraft.get(draft.id)
    const contact = reminder?.contact_id ? contactById.get(reminder.contact_id) : undefined
    return {
      ...draft,
      purpose: reminder?.title || draft.subject,
      contactName: contact?.preferred_name || (contact ? `${contact.first_name} ${contact.last_name}` : 'General campaign'),
      recipient: draft.recipients[0] || 'No recipient',
    }
  })
  const summary = {
    Properties: { count: activeProperties.length, note: 'Active property listings' },
    Approvals: { count: pendingDrafts.length, note: 'Email drafts awaiting review' },
    'Follow-ups': { count: dueFollowUps.length, note: 'Due or overdue client follow-ups' },
  } as const

  const access = await getDashboardAccessContext()
  const calendarEvents = access ? await propertyRequest<{id:string;organizer_id:string;title:string;all_day:boolean;starts_at:string|null;start_date:string|null;end_date:string|null}[]>(
    'calendar_events?status=eq.active&select=id,organizer_id,title,all_day,starts_at,start_date,end_date&limit=300',
  ).catch(() => []) : []
  const calendarAttendees = access ? await propertyRequest<{event_id:string;user_id:string;response_status:string}[]>(
    `calendar_attendees?user_id=eq.${access.user.id}&removed_at=is.null&response_status=in.(accepted,assigned)&select=event_id,user_id,response_status&limit=300`,
  ).catch(() => []) : []
  const pendingCalendarInvitations = access ? await propertyRequest<{id:string;event_id:string}[]>(
    `calendar_attendees?user_id=eq.${access.user.id}&removed_at=is.null&mode=eq.invited&response_status=eq.pending&select=id,event_id&limit=100`,
  ).catch(() => []) : []
  const calendarCanceledEvents = access ? await propertyRequest<{id:string;title:string}[]>(
    'calendar_events?status=eq.canceled&select=id,title&order=canceled_at.desc&limit=300',
  ).catch(() => []) : []
  const calendarNoticeRows = access ? await propertyRequest<{id:string;event_id:string;removed_at:string|null}[]>(
    `calendar_attendees?user_id=eq.${access.user.id}&cancellation_seen_at=is.null&select=id,event_id,removed_at&limit=300`,
  ).catch(() => []) : []
  const participantEventIds = new Set(calendarAttendees.map(attendee => attendee.event_id))
  const todayPacific = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
  const upcomingEvents = calendarEvents.filter(event =>
    (event.organizer_id === access?.user.id || participantEventIds.has(event.id)) &&
    (event.all_day ? (event.end_date || '') > todayPacific : (event.starts_at || '') >= new Date().toISOString()),
  ).sort((a,b) => (a.starts_at || a.start_date || '').localeCompare(b.starts_at || b.start_date || '')).slice(0,8)
  const missingInvitationIds = [...new Set(pendingCalendarInvitations.map(attendee=>attendee.event_id).filter(id=>!calendarEvents.some(event=>event.id===id)))]
  const additionalInvitationEvents = missingInvitationIds.length ? await propertyRequest<typeof calendarEvents>(
    `calendar_events?id=in.(${missingInvitationIds.join(',')})&status=eq.active&select=id,organizer_id,title,all_day,starts_at,start_date,end_date`,
  ).catch(()=>[]) : []
  const invitationItems = pendingCalendarInvitations.map(attendee=>({attendee,event:[...calendarEvents,...additionalInvitationEvents].find(event=>event.id===attendee.event_id)})).filter(item=>item.event)
  const calendarNotices = calendarNoticeRows.map(attendee=>({attendee,event:calendarEvents.find(event=>event.id===attendee.event_id)||calendarCanceledEvents.find(event=>event.id===attendee.event_id)}))
    .filter(item=>item.event&&(item.attendee.removed_at||calendarCanceledEvents.some(event=>event.id===item.attendee.event_id)))

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar" aria-label="Dashboard navigation">
        <div className="dashboard-brand">
          <Image
            src="/er-logo.png"
            alt="Halcyon Real Estate"
            width={116}
            height={48}
            priority
            className="dashboard-brand-logo"
          />
          <div className="dashboard-brand-copy">
            <span className="dashboard-brand-name">Halcyon</span>
            <span className="dashboard-brand-caption">REAL ESTATE</span>
          </div>
        </div>

        <div className="dashboard-sidebar-label">WORKSPACE</div>
        <nav className="dashboard-navigation" aria-label="Workspace sections">
          {navigation.map(({ label, icon: Icon, active, href }) => (
            href ? <Link className="dashboard-nav-item" key={label} href={href}><Icon aria-hidden="true" size={18} strokeWidth={1.8} /><span>{label}</span></Link> : <div
              className={`dashboard-nav-item${active ? ' is-active' : ''}`}
              key={label}
              aria-current={active ? 'page' : undefined}
              aria-disabled={active ? undefined : true}
              title={active ? undefined : `${label} is not available yet`}
            >
              <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
              <span>{label}</span>
              {!active && <span className="dashboard-nav-status">Soon</span>}
            </div>
          ))}
        </nav>

        <div className="dashboard-sidebar-foot">
          <div className="dashboard-lock-icon"><LockKeyhole size={16} aria-hidden="true" /></div>
          <div>
            <strong>Private workspace</strong>
            <span>You are signed in to your Halcyon workspace.</span>
          </div>
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <div className="dashboard-breadcrumb">Workspace <ChevronRight size={14} aria-hidden="true" /> Today</div>
          <div className="dashboard-topbar-actions"><span className="dashboard-preview-pill"><span /> Private workspace</span><DashboardProfileMenu firstName={access?.firstName} lastName={access?.lastName} email={access?.user.email||'Halcyon user'}/></div>
        </header>

        <div className="dashboard-content">
          <section className="dashboard-welcome" aria-labelledby="dashboard-title">
            <div>
              <p className="dashboard-eyebrow">HALCYON REAL ESTATE</p>
              <h1 id="dashboard-title">Your day, at a glance.</h1>
              <p className="dashboard-intro">A calm home for property details, client follow-ups, and the work waiting for your review.</p>
            </div>
          </section>

          <div className="dashboard-preview-notice" role="status">
            <span className="dashboard-notice-icon"><LockKeyhole size={16} aria-hidden="true" /></span>
            <p><strong>Workspace setup is in progress.</strong> Properties and the daily CRM action queue are available. Email sending remains manual.</p>
          </div>

          <section className="dashboard-overview" aria-label="Workspace overview">
            {overview.map(({ label, icon: Icon }) => {
              const item = summary[label as keyof typeof summary]
              const card = <>
                <div className="dashboard-card-icon"><Icon size={18} aria-hidden="true" /></div>
                <div className="dashboard-overview-copy">
                  <span>{label}</span>
                  <p>{item.note}</p>
                </div>
                <span className="dashboard-summary-value" aria-label={`${item.count} ${item.note.toLowerCase()}`}>{item.count}</span>
                <span className="dashboard-empty-value" aria-label="Not available yet">—</span>
              </>
              return label === 'Approvals'
                ? <Link className="dashboard-overview-card dashboard-overview-link" href="/dashboard/email" key={label}>{card}</Link>
                : <article className="dashboard-overview-card" key={label}>{card}</article>
            })}
          </section>

          <section className="dashboard-focus-grid" aria-label="Today's dashboard">
            <article className="dashboard-panel dashboard-queue-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <p className="dashboard-section-kicker">FOR YOUR REVIEW</p>
                  <h2>Today&apos;s queue</h2>
                </div>
                <div className="dashboard-queue-controls"><span className="dashboard-panel-state">{reminders.length ? `${reminders.length} ${showResolved ? 'shown' : 'pending'}` : 'Clear'}</span><Link className="dashboard-panel-link" href={showResolved ? '/dashboard' : '/dashboard?showResolved=1'}>{showResolved ? 'Hide resolved' : 'Show resolved'}</Link></div>
              </div>
              {reminders.length ? <div className="dashboard-reminder-list">{reminders.map(reminder => <article key={reminder.id}><span>{reminder.reminder_type.replaceAll('_',' ')}{reminder.status==='completed'||reminder.status==='dismissed'?` · ${reminder.status}`:''}</span><strong>{reminder.title}</strong><time dateTime={reminder.due_at}>{new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium',timeStyle:'short'}).format(new Date(reminder.due_at))}</time></article>)}</div> : <div className="dashboard-empty-state">
                <div className="dashboard-empty-icon"><MessageCircle size={21} aria-hidden="true" /></div>
                <h3>{showResolved ? 'No reminders to show' : 'No reminders due'}</h3>
                <p>The daily CRM check will add birthdays, anniversaries, follow-ups, and upcoming open houses.</p>
              </div>}
            </article>

            <article className="dashboard-panel dashboard-approvals-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <p className="dashboard-section-kicker">EMAIL APPROVALS</p>
                  <h2>Waiting for review</h2>
                </div>
                <Link className="dashboard-panel-state dashboard-panel-link" href="/dashboard/email">Open drafts</Link>
              </div>
              {approvalItems.length ? <div className="dashboard-approval-list">{approvalItems.map(item => <Link href={`/dashboard/email#draft-${item.id}`} key={item.id}><span>{item.contactName} · {item.recipient}</span><strong>{item.purpose}</strong><time dateTime={item.created_at}>Draft awaiting approval</time></Link>)}</div> : <div className="dashboard-empty-state dashboard-empty-state-compact"><div className="dashboard-empty-icon"><CheckCheck size={21} aria-hidden="true" /></div><h3>No email drafts waiting</h3><p>New CRM campaign drafts will appear here until they are approved or rejected.</p></div>}
            </article>

            <article className="dashboard-panel dashboard-activity-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <p className="dashboard-section-kicker">PROPERTY UPDATES</p>
                  <h2>Recent activity</h2>
                </div>
                <span className="dashboard-panel-state">Not connected</span>
              </div>
              <div className="dashboard-empty-state dashboard-empty-state-compact">
                <div className="dashboard-empty-icon"><Building2 size={21} aria-hidden="true" /></div>
                <h3>No activity to show yet</h3>
                <p>Property updates will appear here after the property workspace is available.</p>
              </div>
            </article>
            <article className="dashboard-panel dashboard-calendar-panel">
              <div className="dashboard-panel-heading"><div><p className="dashboard-section-kicker">YOUR CALENDAR</p><h2>Upcoming events</h2></div><Link className="dashboard-panel-link" href="/dashboard/calendar">Open calendar</Link></div>
              {upcomingEvents.length ? <div className="dashboard-approval-list">{upcomingEvents.map(event => <Link href={`/dashboard/calendar#event-${event.id}`} key={event.id}><strong>{event.title}</strong><span>{event.all_day ? event.start_date : new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium',timeStyle:'short'}).format(new Date(event.starts_at!))}</span></Link>)}</div> : <p>No upcoming appointments on your calendar.</p>}
            </article>
            {calendarNotices.length>0&&<article className="dashboard-panel dashboard-calendar-panel"><div className="dashboard-panel-heading"><h2>Schedule changes</h2><Link href="/dashboard/calendar#calendar-notices">Open calendar</Link></div>{calendarNotices.map(({attendee,event})=><div className="calendar-invitation" key={attendee.id}><span>{event!.title}: {attendee.removed_at?'you were removed':'event canceled'}</span><form action={acknowledgeCalendarCancellation}><input type="hidden" name="attendee_id" value={attendee.id}/><button type="submit">Dismiss</button></form></div>)}</article>}
            <article className="dashboard-panel dashboard-calendar-panel">
              <div className="dashboard-panel-heading"><div><p className="dashboard-section-kicker">CALENDAR</p><h2>Event invitations ({invitationItems.length})</h2></div><Link className="dashboard-panel-link" href="/dashboard/calendar#invitations">Open invitations</Link></div>
              {invitationItems.length ? <div className="calendar-today-invitations">{invitationItems.map(({attendee,event})=><div key={attendee.id}><Link href={`/dashboard/calendar#invitations`}>{event!.title}</Link><div className="calendar-response-actions">{(['accepted','declined'] as const).map(response=><form action={respondCalendarInvitation} key={response}><input type="hidden" name="attendee_id" value={attendee.id}/><input type="hidden" name="response" value={response}/><button type="submit">{response==='accepted'?'Accept':'Decline'}</button></form>)}</div></div>)}</div> : <p>No pending event invitations.</p>}
            </article>
          </section>

          <section className="dashboard-modules-section" aria-labelledby="modules-heading">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-section-kicker">YOUR WORKSPACE</p>
                <h2 id="modules-heading">Tools for the work ahead</h2>
              </div>
              <span className="dashboard-section-caption">Workspace tools</span>
            </div>
            <div className="dashboard-module-grid">
              {modules.map(({ title, detail, icon: Icon, href }) => (
                <article className="dashboard-module-card" key={title}>
                  <div className="dashboard-module-icon"><Icon size={19} aria-hidden="true" /></div>
                  <div className="dashboard-module-copy">
                    <h3>{title}</h3>
                    <p>{detail}</p>
                  </div>
                  {href ? <Link className="property-module-link" href={href}>Open workspace</Link> : <span className="dashboard-coming-soon">Coming later</span>}
                </article>
              ))}
            </div>
          </section>

          <footer className="dashboard-page-foot">A private workspace for Halcyon Real Estate</footer>
        </div>
      </div>
    </div>
  )
}
