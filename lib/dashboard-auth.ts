import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const SESSION_COOKIE = 'halcyon_dashboard_session'
const SESSION_DURATION_SECONDS = 60 * 60 * 8
const MIN_PASSWORD_LENGTH = 12
const MIN_SESSION_SECRET_LENGTH = 32

type DashboardSession = {
  username: string
  expiresAt: number
  version: 1
}

function getCredentials() {
  const username = process.env.DASHBOARD_USERNAME
  const password = process.env.DASHBOARD_PASSWORD
  const sessionSecret = process.env.DASHBOARD_SESSION_SECRET

  if (
    !username ||
    !password || password.length < MIN_PASSWORD_LENGTH ||
    !sessionSecret || sessionSecret.length < MIN_SESSION_SECRET_LENGTH
  ) {
    return null
  }

  return { username, password, sessionSecret }
}

export function isDashboardLoginConfigured() {
  return getCredentials() !== null
}

function constantTimeEqual(candidate: string, expected: string) {
  const candidateDigest = createHash('sha256').update(candidate).digest()
  const expectedDigest = createHash('sha256').update(expected).digest()
  return timingSafeEqual(candidateDigest, expectedDigest) && candidate.length === expected.length
}

export function verifyDashboardCredentials(username: string, password: string) {
  const credentials = getCredentials()
  if (!credentials) return false

  const usernameMatches = constantTimeEqual(username, credentials.username)
  const passwordMatches = constantTimeEqual(password, credentials.password)
  return usernameMatches && passwordMatches
}

function signPayload(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export async function createDashboardSession(username: string) {
  const credentials = getCredentials()
  if (!credentials) throw new Error('Dashboard login is not configured.')

  const session: DashboardSession = {
    username,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
    version: 1,
  }
  const payload = Buffer.from(JSON.stringify(session)).toString('base64url')
  const token = `${payload}.${signPayload(payload, credentials.sessionSecret)}`
  const cookieStore = await cookies()

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_DURATION_SECONDS,
  })
}

export async function clearDashboardSession() {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}

export async function hasDashboardSession() {
  const credentials = getCredentials()
  if (!credentials) return false

  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token || token.length > 1024) return false

  const [payload, signature, extra] = token.split('.')
  if (!payload || !signature || extra !== undefined) return false

  const expectedSignature = signPayload(payload, credentials.sessionSecret)
  if (!constantTimeEqual(signature, expectedSignature)) return false

  try {
    const decoded = Buffer.from(payload, 'base64url').toString('utf8')
    const session = JSON.parse(decoded) as DashboardSession
    return (
      session.version === 1 &&
      session.username === credentials.username &&
      Number.isInteger(session.expiresAt) &&
      session.expiresAt > Math.floor(Date.now() / 1000)
    )
  } catch {
    return false
  }
}
