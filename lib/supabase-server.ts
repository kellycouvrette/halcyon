import 'server-only'
import { getDashboardAccessContext } from './dashboard-auth'

export class SupabaseDatabaseError extends Error {
  constructor(public readonly operation: string, public readonly status: number, public readonly code: string) {
    super(`Supabase ${operation} failed (HTTP ${status}, code ${code}).`)
    this.name = 'SupabaseDatabaseError'
  }
}

export function logDatabaseFailure(context: string, error: unknown) {
  // Never log raw provider messages/details: constraint errors can contain row values.
  console.error(context, error instanceof SupabaseDatabaseError
    ? { operation: error.operation, status: error.status, code: error.code,
        hint: error.code === 'PGRST102' ? 'Check JSON syntax and identical column sets in bulk rows.' : undefined }
    : { code: 'UNEXPECTED_ERROR' })
}

function supabaseUrl() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!url) throw new Error('Supabase is not configured.')
  return url.replace(/\/$/, '')
}

function publishableKey() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!key) throw new Error('Supabase is not configured.')
  return key
}

function adminKey() {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error('Supabase administrative access is not configured.')
  return key
}

function operationFor(path: string, method: string) {
  const table = path.split('?')[0]
  return `${method} ${/^[a-z_]+$/.test(table) ? table : 'database'}`
}

async function responseJson<T>(response: Response, operation: string): Promise<T> {
  if (!response.ok) {
    const payload = await response.json().catch(() => null)
    const code = typeof payload?.code === 'string' && /^[A-Z0-9]{5,12}$/.test(payload.code) ? payload.code : 'UNKNOWN'
    const error = new SupabaseDatabaseError(operation, response.status, code)
    logDatabaseFailure('Database request failed', error)
    throw error
  }
  const body = await response.text()
  return body.trim() ? JSON.parse(body) as T : undefined as T
}

async function restRequest<T>(path: string, init: RequestInit | undefined, apiKey: string, accessToken: string) {
  const method = init?.method || 'GET'
  const response = await fetch(`${supabaseUrl()}/rest/v1/${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  })
  return responseJson<T>(response, operationFor(path, method))
}

/** Ordinary database access always carries the verified dashboard user's JWT. */
export async function supabaseDatabaseRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const context = await getDashboardAccessContext()
  if (!context) throw new SupabaseDatabaseError(operationFor(path, init?.method || 'GET'), 401, 'UNAUTHENTICATED')
  return restRequest<T>(path, init, publishableKey(), context.accessToken)
}

/** Public reads use the publishable key and rely on narrowly scoped anonymous RLS. */
export async function supabasePublicDatabaseRequest<T>(path: string, init?: RequestInit): Promise<T> {
  return restRequest<T>(path, init, publishableKey(), publishableKey())
}

/** Reserved for the CRON_SECRET-protected daily check and owner administration. */
export async function supabaseAdminDatabaseRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const key = adminKey()
  return restRequest<T>(path, init, key, key)
}

async function storageRequest<T>(path: string, init: RequestInit | undefined, apiKey: string, accessToken: string): Promise<T> {
  const response = await fetch(`${supabaseUrl()}/storage/v1/${path}`, {
    ...init,
    cache: 'no-store',
    headers: { apikey: apiKey, Authorization: `Bearer ${accessToken}`, ...(init?.headers || {}) },
  })
  if (!response.ok) throw new Error(`Supabase storage request failed (${response.status}).`)
  const body = await response.text()
  return body.trim() ? JSON.parse(body) as T : undefined as T
}

/** Private property photo access is scoped to the current active dashboard member. */
export async function supabaseStorageRequest<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const context = await getDashboardAccessContext()
  if (!context) throw new Error('Dashboard authentication is required for private storage.')
  return storageRequest<T>(path, init, publishableKey(), context.accessToken)
}

function encodedObjectPath(objectPath: string) {
  if (!objectPath || objectPath.startsWith('/') || objectPath.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Invalid storage path.')
  }
  return objectPath.split('/').map(encodeURIComponent).join('/')
}

export async function createPrivateStorageSignedUrl(bucket: string, objectPath: string, expiresIn = 3600) {
  const result = await supabaseStorageRequest<{ signedURL?: string }>(
    `object/sign/${encodeURIComponent(bucket)}/${encodedObjectPath(objectPath)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn }) },
  )
  if (!result?.signedURL) throw new Error('Supabase did not return a signed photo URL.')
  if (/^https?:\/\//i.test(result.signedURL)) return result.signedURL
  const signedPath = result.signedURL.startsWith('/') ? result.signedURL : `/${result.signedURL}`
  return `${supabaseUrl()}/storage/v1${signedPath}`
}

/** Public listing images are only issued for cover photos whose parent is publicly listed by RLS. */
export function publicListingPhotoUrl(objectPath: string) {
  return `/api/public/property-photo/${encodedObjectPath(objectPath)}`
}

export async function downloadPrivateStorageObject(bucket: string, objectPath: string) {
  const context = await getDashboardAccessContext()
  if (!context) throw new Error('Dashboard authentication is required for private storage.')
  const response = await fetch(`${supabaseUrl()}/storage/v1/object/authenticated/${encodeURIComponent(bucket)}/${encodedObjectPath(objectPath)}`, {
    headers: { apikey: publishableKey(), Authorization: `Bearer ${context.accessToken}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`Supabase storage request failed (${response.status}).`)
  return new Uint8Array(await response.arrayBuffer())
}
