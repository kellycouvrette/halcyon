import Link from 'next/link'
import Image from 'next/image'
import { Building2, CheckCheck, FileText, LayoutDashboard, LockKeyhole, MapPin, Settings2, Sparkles, Star, UsersRound } from 'lucide-react'
import { logout } from '@/app/dashboard/actions'

const navigation: { label: string; icon: typeof LayoutDashboard; href?: string }[] = [
  { label: 'Today', icon: LayoutDashboard, href: '/dashboard' },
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

export function DashboardWorkspaceShell({ children, active }: { children: React.ReactNode; active: string }) {
  return <div className="dashboard-shell"><aside className="dashboard-sidebar" aria-label="Dashboard navigation"><div className="dashboard-brand"><Image src="/er-logo.png" alt="Halcyon Real Estate" width={116} height={48} className="dashboard-brand-logo" /><div className="dashboard-brand-copy"><span className="dashboard-brand-name">Halcyon</span><span className="dashboard-brand-caption">REAL ESTATE</span></div></div><div className="dashboard-sidebar-label">WORKSPACE</div><nav className="dashboard-navigation" aria-label="Workspace sections">{navigation.map(({ label, icon: Icon, href }) => href ? <Link className={`dashboard-nav-item${active === href ? ' is-active' : ''}`} href={href} key={label} aria-current={active === href ? 'page' : undefined}><Icon aria-hidden="true" size={18} strokeWidth={1.8} /><span>{label}</span></Link> : <div className="dashboard-nav-item" aria-disabled="true" key={label}><Icon aria-hidden="true" size={18} strokeWidth={1.8} /><span>{label}</span><span className="dashboard-nav-status">Soon</span></div>)}</nav><div className="dashboard-sidebar-foot"><div className="dashboard-lock-icon"><LockKeyhole size={16} aria-hidden="true" /></div><div><strong>Private workspace</strong><span>You are signed in to your Halcyon workspace.</span></div></div></aside><div className="dashboard-main"><header className="dashboard-topbar"><div className="dashboard-breadcrumb"><Link href="/dashboard">Workspace</Link></div><form action={logout}><button className="dashboard-signout" type="submit">Sign out</button></form></header><main className="dashboard-content">{children}</main></div></div>
}
