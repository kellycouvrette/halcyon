// Local one-time administrator utility. Does not send email; share the generated link personally.
import { createClient } from '@supabase/supabase-js'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'

const envPath = path.join(process.cwd(), '.env.local')
if (existsSync(envPath)) process.loadEnvFile(envPath)
// This utility only uses Supabase Auth. Disable the unused Realtime transport
// so it can run on the repository's Node 20 development runtime.
class DisabledRealtimeTransport {}
const roleIndex = process.argv.indexOf('--role')
const role = roleIndex >= 0 ? process.argv[roleIndex + 1] : 'owner'
if (!['owner', 'admin', 'member'].includes(role)) {
  throw new Error('Role must be owner, admin, or member.')
}
if (!process.argv.includes('--execute')) {
  console.error('No invitation generated. Run this local utility with --execute only when ready to invite the user.')
  process.exit(2)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SECRET_KEY
const appBaseUrl = process.env.APP_BASE_URL
if (!url || !key || !appBaseUrl) throw new Error('Supabase server configuration is missing.')
const base = new URL(appBaseUrl)
if (base.protocol !== 'https:' || base.hostname !== 'halcyonca.com') {
  throw new Error('Set APP_BASE_URL to the live HTTPS dashboard origin before generating the invitation.')
}
const prompt = createInterface({ input: stdin, output: stdout })
try {
  const email = (await prompt.question(`${role} email: `)).trim().toLowerCase()
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) throw new Error('Enter a valid owner email.')
  const confirmation = await prompt.question(`Type INVITE ${role.toUpperCase()} to generate the one-time invitation link: `)
  if (confirmation !== `INVITE ${role.toUpperCase()}`) throw new Error('Invitation cancelled; no link generated.')
  const supabase = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    realtime: { transport: DisabledRealtimeTransport },
  })
  const { data, error } = await supabase.auth.admin.generateLink({
    type: 'invite',
    email,
    options: { redirectTo: new URL('/dashboard/auth/callback', base).toString() },
  })
  if (error || !data.user || !data.properties.hashed_token) throw new Error('Supabase did not create the invitation link.')
  const { error: membershipError } = await supabase.from('dashboard_users').upsert({
    user_id: data.user.id, email, role, is_active: true,
  }, { onConflict: 'user_id' })
  if (membershipError) throw new Error('Invitation exists but membership could not be saved. Check Supabase dashboard_users before retrying.')
  console.log(`\n${role} membership established. Email this one-time invitation link to the user personally:\n`)
  const inviteUrl = new URL('/dashboard/auth/callback', base)
  inviteUrl.searchParams.set('token_hash', data.properties.hashed_token)
  inviteUrl.searchParams.set('type', 'invite')
  inviteUrl.searchParams.set('next', '/dashboard/reset-password?invite=1')
  console.log(inviteUrl.toString())
  console.log('\nTreat this link as a password-reset credential. Do not paste it into chat or commit it.')
} finally {
  prompt.close()
}
