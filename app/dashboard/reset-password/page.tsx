import { redirect } from 'next/navigation'
import { updateRecoveredPassword } from '../actions'
import { hasDashboardSession } from '@/lib/dashboard-auth'

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string; invite?: string }> }) {
  if (!await hasDashboardSession()) redirect('/dashboard?error=invalid')
  const { error, invite } = await searchParams
  return <section className="dashboard-login-screen"><div className="dashboard-login-card">
    <p className="dashboard-login-eyebrow">{invite ? 'OWNER INVITATION' : 'ACCOUNT RECOVERY'}</p><h1>Choose {invite ? 'your' : 'a new'} password.</h1>
    <p className="dashboard-login-intro">Use at least 12 characters.{invite ? ' Add your name so the workspace can identify you.' : ''}</p>
    <form action={updateRecoveredPassword} className="dashboard-login-form">
      {invite&&<><label htmlFor="first-name">First name</label><input id="first-name" name="first_name" maxLength={80} autoComplete="given-name" required/><label htmlFor="last-name">Last name</label><input id="last-name" name="last_name" maxLength={80} autoComplete="family-name" required/></>}
      <label htmlFor="new-password">New password</label>
      <input id="new-password" name="password" type="password" minLength={12} maxLength={1024} autoComplete="new-password" required />
      {error && <p className="dashboard-login-error" role="alert">{error==='name'?'Enter a valid first and last name.':error==='profile'?'Password changed, but your name could not be saved. Sign in and try again.':'Could not update that password. Request a new reset link and try again.'}</p>}
      <button className="dashboard-login-submit" type="submit">Update password</button>
    </form>
  </div></section>
}
