import 'server-only'
import { propertyRequest } from './dashboard-properties'

const mailingAddress = () => process.env.EMAIL_MAILING_ADDRESS || '14282 Danielson Street, Poway, CA 92064'
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

export function addRequiredFooter(body: string, draftId: string) {
  return `${body}<hr><p style="font-size:12px;color:#666">Halcyon Real Estate Services<br>${mailingAddress()}<br><a href="${(process.env.APP_BASE_URL || 'http://localhost:3000').replace(/\/$/, '')}/unsubscribe?draft=${encodeURIComponent(draftId)}">Unsubscribe</a></p>`
}
export function addCalendarFooter(body: string) {
  return `${body}<hr><p style="font-size:12px;color:#666">Halcyon Real Estate Services<br>${mailingAddress()}<br>Reply to this email to discuss your appointment.</p>`
}
type ContactLookup = <T>(path: string, init?: RequestInit) => Promise<T>
export class ResendRejectedError extends Error { constructor(message: string, public readonly status: number) { super(message) } }

export async function eligibleRecipients(raw: string[], testMode: boolean, contactLookup: ContactLookup = propertyRequest) {
  const unique = [...new Set(raw.map(value => value.trim().toLowerCase()).filter(Boolean))]
  if (unique.some(email => !validEmail(email))) throw Error('Enter valid email addresses.')
  if (testMode) {
    const test = process.env.EMAIL_TEST_RECIPIENT?.trim().toLowerCase()
    if (!test || unique.some(email => email !== test)) throw Error('Test mode only allows EMAIL_TEST_RECIPIENT.')
    return unique
  }
  const contacts = await contactLookup<{email: string|null; email_marketing_consent: boolean; unsubscribed: boolean; suppressed: boolean}[]>(`contacts?email=in.(${unique.join(',')})&select=email,email_marketing_consent,unsubscribed,suppressed`)
  const allowed = new Set(contacts.filter(contact => contact.email && contact.email_marketing_consent && !contact.unsubscribed && !contact.suppressed).map(contact => contact.email!.toLowerCase()))
  if (unique.some(email => !allowed.has(email))) throw Error('Every recipient must have consent and must not be unsubscribed or suppressed.')
  return unique
}

type ResendAttachment = {filename: string; content: string; content_type?: string}
export async function sendResendEmail(draftId: string, recipients: string[], subject: string, bodyHtml: string, transactional = false, attachments?: ResendAttachment[], senderOverride?: string, replyToOverride?: string, releaseTestRecipientRestriction = false) {
  const key = process.env.RESEND_API_KEY
  const from = senderOverride?.trim() || process.env.EMAIL_FROM
  const replyTo = (replyToOverride?.trim() || process.env.EMAIL_REPLY_TO)?.toLowerCase()
  const mode = process.env.EMAIL_TEST_MODE
  if (mode !== 'true' && mode !== 'false') throw Error('EMAIL_TEST_MODE must be explicitly true or false.')
  const testMode = mode === 'true'
  const testRecipient = process.env.EMAIL_TEST_RECIPIENT?.trim().toLowerCase()
  const senderEmail = from?.match(/<([^>]+)>/)?.[1] || from
  if (!replyTo || !validEmail(replyTo)) throw Error('EMAIL_REPLY_TO is missing or invalid.')
  if (!key || !from) throw Error('Resend email configuration is missing.')
  if (!senderEmail || !validEmail(senderEmail.trim())) throw Error('EMAIL_FROM is missing or invalid.')
  if (testMode && !releaseTestRecipientRestriction) {
    if (!testRecipient || recipients.length === 0 || recipients.some(email => email.trim().toLowerCase() !== testRecipient)) throw Error('Test mode only allows EMAIL_TEST_RECIPIENT.')
    const sender = senderEmail.trim().toLowerCase()
    if (sender !== 'onboarding@resend.dev' && !sender.endsWith('@halcyonca.com')) throw Error('Test mode requires an approved sender address.')
  }
  const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': draftId }, body: JSON.stringify({ from, to: recipients, reply_to: replyTo, subject, html: transactional ? addCalendarFooter(bodyHtml) : addRequiredFooter(bodyHtml, draftId), ...(attachments?.length ? { attachments } : {}) }) })
  const body = await response.text()
  let data: {id?: string; message?: string}
  try { data = JSON.parse(body) } catch { data = { message: body } }
  if (!response.ok) throw new ResendRejectedError(data.message || `Resend request failed (${response.status}).`, response.status)
  if (!data.id) throw Error('Resend did not return a message ID.')
  return data.id
}
