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
  LogOut,
  MapPin,
  MessageCircle,
  Settings2,
  Sparkles,
  Star,
  UsersRound,
} from 'lucide-react'
import { login, logout } from './actions'
import { hasDashboardSession, isDashboardLoginConfigured } from '@/lib/dashboard-auth'

const navigation = [
  { label: 'Today', icon: LayoutDashboard, active: true },
  { label: 'Properties', icon: Building2, href: '/dashboard/properties' },
  { label: 'CRM & Contacts', icon: UsersRound },
  { label: 'Marketing Studio', icon: Sparkles },
  { label: 'Documents', icon: FileText },
  { label: 'Neighborhood & SEO', icon: MapPin },
  { label: 'Reviews', icon: Star },
  { label: 'Tasks & Approvals', icon: CheckCheck },
  { label: 'Settings', icon: Settings2 },
]

const overview = [
  {
    label: 'Properties',
    note: 'Manage your property records',
    icon: Building2,
  },
  {
    label: 'Approvals',
    note: 'Your review queue will appear here',
    icon: CheckCheck,
  },
  {
    label: 'Follow-ups',
    note: 'Daily reminders are not connected yet',
    icon: CalendarDays,
  },
]

const modules = [
  { title: 'Properties', detail: 'Keep listing details in one place.', icon: Building2, href: '/dashboard/properties' },
  { title: 'CRM & Contacts', detail: 'Organize relationships and follow-ups.', icon: UsersRound },
  { title: 'Marketing Studio', detail: 'Prepare branded property materials.', icon: Sparkles },
  { title: 'Documents', detail: 'Create flyers and tri-fold drafts.', icon: FileText },
  { title: 'Neighborhood & SEO', detail: 'Plan useful, reviewed content.', icon: MapPin },
  { title: 'Reviews', detail: 'Review feedback and response drafts.', icon: Star },
  { title: 'Tasks & Approvals', detail: 'Keep pending decisions together.', icon: CheckCheck },
  { title: 'Settings', detail: 'Workspace preferences and connections.', icon: Settings2 },
]

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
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
            <form action={login} className="dashboard-login-form">
              <label htmlFor="dashboard-username">Username</label>
              <input
                id="dashboard-username"
                name="username"
                type="text"
                autoComplete="username"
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

              {loginError && (
                <p className="dashboard-login-error" role="alert">
                  That username or password didn&apos;t match. Please try again.
                </p>
              )}

              <button className="dashboard-login-submit" type="submit">
                Sign in <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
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
          <div className="dashboard-topbar-actions">
            <span className="dashboard-preview-pill"><span /> Private workspace</span>
            <form action={logout}>
              <button className="dashboard-signout" type="submit">
                <LogOut size={15} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </form>
          </div>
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
            <p><strong>Workspace setup is in progress.</strong> Properties are available. Contacts and approvals are not connected yet.</p>
          </div>

          <section className="dashboard-overview" aria-label="Workspace overview">
            {overview.map(({ label, note, icon: Icon }) => (
              <article className="dashboard-overview-card" key={label}>
                <div className="dashboard-card-icon"><Icon size={18} aria-hidden="true" /></div>
                <div className="dashboard-overview-copy">
                  <span>{label}</span>
                  <p>{note}</p>
                </div>
                <span className="dashboard-empty-value" aria-label="Not available yet">—</span>
              </article>
            ))}
          </section>

          <section className="dashboard-focus-grid" aria-label="Today's dashboard">
            <article className="dashboard-panel dashboard-queue-panel">
              <div className="dashboard-panel-heading">
                <div>
                  <p className="dashboard-section-kicker">FOR YOUR REVIEW</p>
                  <h2>Today&apos;s queue</h2>
                </div>
                <span className="dashboard-panel-state">Not connected</span>
              </div>
              <div className="dashboard-empty-state">
                <div className="dashboard-empty-icon"><MessageCircle size={21} aria-hidden="true" /></div>
                <h3>Your review queue will live here</h3>
                <p>Email drafts, reminders, and approval requests will appear here once those tools are set up.</p>
              </div>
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
          </section>

          <section className="dashboard-modules-section" aria-labelledby="modules-heading">
            <div className="dashboard-section-heading">
              <div>
                <p className="dashboard-section-kicker">YOUR WORKSPACE</p>
                <h2 id="modules-heading">Tools for the work ahead</h2>
              </div>
              <span className="dashboard-section-caption">Available in future steps</span>
            </div>
            <div className="dashboard-module-grid">
              {modules.map(({ title, detail, icon: Icon, href }) => (
                <article className="dashboard-module-card" key={title}>
                  <div className="dashboard-module-icon"><Icon size={19} aria-hidden="true" /></div>
                  <div className="dashboard-module-copy">
                    <h3>{title}</h3>
                    <p>{detail}</p>
                  </div>
                  {href ? <Link className="property-module-link" href={href}>Open properties</Link> : <span className="dashboard-coming-soon">Coming later</span>}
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
