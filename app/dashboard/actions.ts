'use server'

import { redirect } from 'next/navigation'
import {
  clearDashboardSession,
  createDashboardSession,
  isDashboardLoginConfigured,
  verifyDashboardCredentials,
} from '@/lib/dashboard-auth'

export async function login(formData: FormData) {
  const username = formData.get('username')
  const password = formData.get('password')

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    username.length > 254 ||
    password.length > 1024
  ) {
    redirect('/dashboard?error=invalid')
  }

  if (!isDashboardLoginConfigured()) {
    redirect('/dashboard?error=setup')
  }

  if (!verifyDashboardCredentials(username.trim(), password)) {
    redirect('/dashboard?error=invalid')
  }

  await createDashboardSession(username.trim())
  redirect('/dashboard')
}

export async function logout() {
  await clearDashboardSession()
  redirect('/dashboard')
}
