import { redirect } from 'next/navigation'
import { hasDashboardSession } from '@/lib/dashboard-auth'
import { DashboardWorkspaceShell } from '@/components/dashboard-workspace-shell'

export default async function BlogLayout({ children }: { children: React.ReactNode }) {
  if (!await hasDashboardSession()) redirect('/dashboard')
  return <DashboardWorkspaceShell active="/dashboard/blog">{children}</DashboardWorkspaceShell>
}
