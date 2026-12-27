'use server'

import { redirect } from 'next/navigation'
import { clearDashboardSessionLimit, createDashboardAuthClient, getDashboardUser, startDashboardSession } from '@/lib/dashboard-auth'

export async function login(formData: FormData) {
  const email = formData.get('email')
  const password = formData.get('password')
  if (typeof email !== 'string' || typeof password !== 'string' || email.length > 254 || password.length > 1024) redirect('/dashboard?error=invalid')
  let signInFailed = false
  try {
    const supabase = await createDashboardAuthClient()
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    if (!error) await startDashboardSession()
    if (error || !await getDashboardUser()) {
      await supabase.auth.signOut()
      await clearDashboardSessionLimit()
      signInFailed = true
    }
  } catch {
    redirect('/dashboard?error=setup')
  }
  if (signInFailed) redirect('/dashboard?error=invalid')
  redirect('/dashboard')
}

export async function logout() {
  const supabase = await createDashboardAuthClient()
  await supabase.auth.signOut()
  await clearDashboardSessionLimit()
  redirect('/dashboard')
}

export async function requestPasswordRecovery(formData: FormData) {
  const email = formData.get('email')
  if (typeof email !== 'string' || email.length > 254) redirect('/dashboard?recovery=sent')
  try {
    const supabase = await createDashboardAuthClient()
    const base = process.env.APP_BASE_URL
    if (base) await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${base.replace(/\/$/, '')}/dashboard/auth/callback?next=/dashboard/reset-password` })
  } catch { /* Always show the same response to avoid exposing account membership. */ }
  redirect('/dashboard?recovery=sent')
}

export async function updateRecoveredPassword(formData: FormData) {
  const password = formData.get('password')
  if (typeof password !== 'string' || password.length < 12 || password.length > 1024) redirect('/dashboard/reset-password?error=password')
  const user = await getDashboardUser()
  if (!user) redirect('/dashboard?error=invalid')
  const supabase = await createDashboardAuthClient()
  const { error } = await supabase.auth.updateUser({ password })
  if (error) redirect('/dashboard/reset-password?error=failed')
  redirect('/dashboard?reset=complete')
}
