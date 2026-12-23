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

export async function createPrivateStorageSignedUrl(bucket: string, objectPath: string, expiresIn = 3600) {
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!projectUrl) throw new Error('Supabase storage is not configured.')

  const encodedBucket = encodeURIComponent(bucket)
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/')
  const result = await supabaseStorageRequest<{ signedURL?: string }>(
    `object/sign/${encodedBucket}/${encodedPath}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn }),
    },
  )
  if (!result?.signedURL) throw new Error('Supabase did not return a signed photo URL.')
  if (/^https?:\/\//i.test(result.signedURL)) return result.signedURL

  const signedPath = result.signedURL.startsWith('/') ? result.signedURL : `/${result.signedURL}`
  return `${projectUrl.replace(/\/$/, '')}/storage/v1${signedPath}`
}
