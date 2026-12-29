import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

const SESSION_COOKIE = 'halcyon_dashboard_started'
const SESSION_SECONDS = 8 * 60 * 60

function signSessionStart(value: string) {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) throw new Error('Dashboard session signing is not configured.')
  return createHmac('sha256', secret).update(value).digest('base64url')
}

export async function startDashboardSession() {
  const value = String(Math.floor(Date.now() / 1000))
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, `${value}.${signSessionStart(value)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SESSION_SECONDS,
  })
}

export async function clearDashboardSessionLimit() {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}

async function hasUnexpiredDashboardSession() {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token || token.length > 128) return false
  const [value, signature, extra] = token.split('.')
  if (!value || !signature || extra !== undefined || !/^\d{10}$/.test(value)) return false
  try {
    const expected = Buffer.from(signSessionStart(value))
    const supplied = Buffer.from(signature)
    return supplied.length === expected.length && timingSafeEqual(supplied, expected) &&
      Number(value) + SESSION_SECONDS > Math.floor(Date.now() / 1000)
  } catch { return false }
}

export async function createDashboardAuthClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Dashboard authentication is not configured.')
  const cookieStore = await cookies()
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) cookieStore.set(name, value, options)
        } catch {
          // Server components cannot write cookies; middleware/protected actions refresh sessions.
        }
      },
    },
  })
}

export async function getDashboardAccessContext() {
  try {
    if (!await hasUnexpiredDashboardSession()) return null
    const supabase = await createDashboardAuthClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return null
    const { data: membership, error: membershipError } = await supabase
      .from('dashboard_users')
      .select('user_id, role, is_active, first_name, last_name')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle()
    if (membershipError || !membership || !['owner', 'admin', 'member'].includes(membership.role)) return null
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session || session.user.id !== user.id) return null
    return { user, accessToken: session.access_token, role: membership.role, firstName: membership.first_name as string|null, lastName: membership.last_name as string|null }
  } catch {
    return null
  }
}

export async function getDashboardUser() {
  return (await getDashboardAccessContext())?.user ?? null
}

export async function hasDashboardSession() {
  return Boolean(await getDashboardUser())
}

export function isDashboardLoginConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
}
