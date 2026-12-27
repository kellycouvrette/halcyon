import 'server-only'

export function googleReviewUrl() {
  const value = process.env.GOOGLE_REVIEW_URL
  if (!value) throw new Error('GOOGLE_REVIEW_URL is not configured.')
  try { return new URL(value).toString() } catch { throw new Error('GOOGLE_REVIEW_URL is invalid.') }
}

const escapeHtml = (value:string) => value.replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character] || character))

export function reviewRequestCampaign(name:string) {
  const safeName = escapeHtml(name || 'there')
  const url = escapeHtml(googleReviewUrl())
  return {
    subject: 'Thank you for working with Halcyon',
    body_html: `<h1>Thank you!</h1><p>We appreciate the opportunity to help. If you have a moment, we would value your honest feedback about your experience with Halcyon Real Estate Services.</p><p><a href="${url}" style="display:inline-block;padding:12px 18px;background:#1f2524;color:#fff;text-decoration:none;border-radius:4px;font-weight:700">Leave a Google Review</a></p><p>Your feedback is entirely optional and should reflect your honest experience.</p>`,
  }
}
