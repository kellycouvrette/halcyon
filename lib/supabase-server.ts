import 'server-only'

/**
 * Server-only Supabase Data API transport. Authentication is intentionally
 * separate: this module only performs database requests with the current
 * development server credential. Replace the credential source here when
 * authenticated user sessions are approved; callers should not need to change.
 */
export async function supabaseDatabaseRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Supabase database storage is not configured.')

  const response = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  })
  if (!response.ok) {
  throw new Error(`Supabase database request failed (${response.status}).`)
}
  const body = await response.text()
return body.trim() ? JSON.parse(body) as T : undefined as T
}

export async function supabaseStorageRequest<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) throw new Error('Supabase storage is not configured.')
  const response = await fetch(`${url}/storage/v1/${path}`, { ...init, cache: 'no-store', headers: { apikey: key, Authorization: `Bearer ${key}`, ...(init?.headers || {}) } })
  if (!response.ok) {
  throw new Error(`Supabase storage request failed (${response.status}).`)
}
  const body = await response.text()
return body.trim() ? JSON.parse(body) as T : undefined as T
}
