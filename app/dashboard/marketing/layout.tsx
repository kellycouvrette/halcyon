import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { DashboardWorkspaceShell } from '@/components/dashboard-workspace-shell'
export default async function Layout({children}:{children:React.ReactNode}){if(!await hasDashboardSession())redirect('/dashboard');return <DashboardWorkspaceShell active="/dashboard/marketing">{children}</DashboardWorkspaceShell>}
