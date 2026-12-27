import { NextResponse } from 'next/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { clearDashboardSessionLimit, createDashboardAuthClient, getDashboardUser, startDashboardSession } from '@/lib/dashboard-auth'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type')
  const next = url.searchParams.get('next')
  const destination = next?.startsWith('/dashboard/') && !next.startsWith('//') ? next : '/dashboard'
  if (!code && (!tokenHash || !['invite', 'recovery'].includes(type || ''))) return NextResponse.redirect(new URL('/dashboard?error=invalid', url.origin))
  const supabase = await createDashboardAuthClient()
  const { error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: type as EmailOtpType })
  if (!error) await startDashboardSession()
  if (error || !await getDashboardUser()) {
    await supabase.auth.signOut()
    await clearDashboardSessionLimit()
    return NextResponse.redirect(new URL('/dashboard?error=invalid', url.origin))
  }
  return NextResponse.redirect(new URL(destination, url.origin))
}
