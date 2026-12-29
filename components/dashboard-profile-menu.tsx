import { logout } from '@/app/dashboard/actions'

function initials(firstName:string|null|undefined,lastName:string|null|undefined,email:string) {
  const names = [firstName,lastName].filter(Boolean).map(value=>value!.trim()[0]).join('').toUpperCase()
  if (names) return names.slice(0,2)
  return email.split('@')[0].split(/[._-]+/).map(part=>part[0]).join('').slice(0,2).toUpperCase() || 'H'
}

export function DashboardProfileMenu({firstName,lastName,email}:{firstName?:string|null;lastName?:string|null;email:string}) {
  const displayName = [firstName,lastName].filter(Boolean).join(' ') || email
  return <details className="dashboard-profile-menu">
    <summary aria-label={`Open profile menu for ${displayName}`}><span className="dashboard-profile-circle">{initials(firstName,lastName,email)}</span></summary>
    <div className="dashboard-profile-popover"><strong>{displayName}</strong><span>{email}</span><form action={logout}><button type="submit">Sign out</button></form></div>
  </details>
}
