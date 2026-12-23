import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { logout } from '../actions'

export default async function PropertiesLayout({ children }: { children: React.ReactNode }) {
  if (!await hasDashboardSession()) redirect('/dashboard')
  return <div className="dashboard-shell">
    <aside className="dashboard-sidebar" aria-label="Dashboard navigation">
      <div className="dashboard-brand">
        <Image src="/er-logo.png" alt="Halcyon Real Estate" width={116} height={48} className="dashboard-brand-logo" />
        <div className="dashboard-brand-copy"><span className="dashboard-brand-name">Halcyon</span><span className="dashboard-brand-caption">REAL ESTATE</span></div>
      </div>
      <div className="dashboard-sidebar-label">WORKSPACE</div>
      <nav className="dashboard-navigation" aria-label="Workspace sections">
        <Link className="dashboard-nav-item" href="/dashboard">Today</Link>
        <Link className="dashboard-nav-item is-active" href="/dashboard/properties" aria-current="page">Properties</Link>
        <div className="dashboard-nav-item" aria-disabled="true">CRM & Contacts <span className="dashboard-nav-status">Soon</span></div>
        <div className="dashboard-nav-item" aria-disabled="true">Marketing Studio <span className="dashboard-nav-status">Soon</span></div>
        <div className="dashboard-nav-item" aria-disabled="true">Documents <span className="dashboard-nav-status">Soon</span></div>
        <div className="dashboard-nav-item" aria-disabled="true">Neighborhood & SEO <span className="dashboard-nav-status">Soon</span></div>
        <div className="dashboard-nav-item" aria-disabled="true">Reviews <span className="dashboard-nav-status">Soon</span></div>
        <div className="dashboard-nav-item" aria-disabled="true">Tasks & Approvals <span className="dashboard-nav-status">Soon</span></div>
        <div className="dashboard-nav-item" aria-disabled="true">Settings <span className="dashboard-nav-status">Soon</span></div>
      </nav>
    </aside>
    <div className="dashboard-main">
      <header className="dashboard-topbar"><div className="dashboard-breadcrumb"><Link href="/dashboard">Workspace</Link> / Properties</div><form action={logout}><button className="dashboard-signout" type="submit">Sign out</button></form></header>
      <main className="dashboard-content">{children}</main>
    </div>
  </div>
}
