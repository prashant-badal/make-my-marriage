'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authHref, authLocale, type RecoveryMode, type RecoveryResult } from '../../auth/routes'
import { clearRecoveryCookies, createAuthClient } from '../../auth/supabase'
import { env } from '../../config/env'

const emailAddress = z.string().trim().max(254).pipe(z.email())
const passwordInput = z.string().min(8).max(1024)

export async function recoverAccount(
  mode: RecoveryMode,
  language: string,
  _previous: RecoveryResult | null,
  form: FormData,
): Promise<RecoveryResult> {
  const locale = authLocale(language)
  if (mode === 'reset') {
    const password = passwordInput.safeParse(form.get('password'))
    if (!password.success) return 'weakPassword'
    if (password.data !== form.get('confirmPassword')) return 'mismatch'

    const supabase = await createAuthClient(true, 'recovery')
    if (!supabase) return 'expired'
    const { data, error } = await supabase.auth.getUser()
    if (error || !data.user) return 'expired'

    const update = await supabase.auth.updateUser({ password: password.data })
    if (update.error?.code === 'weak_password' || update.error?.code === 'same_password') {
      return 'weakPassword'
    }
    if (update.error) return 'retry'
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } finally {
      await clearRecoveryCookies()
    }
    redirect(authHref('login', locale) + (locale === 'hi' ? '&' : '?') + 'notice=password-updated')
  }

  if (mode !== 'forgot' && mode !== 'resend') return 'invalid'
  const email = emailAddress.safeParse(form.get('email'))
  if (!email.success) return 'invalid'

  const reset = mode === 'forgot'
  if (reset) await clearRecoveryCookies()
  const supabase = await createAuthClient(true, reset ? 'recovery' : 'account')
  if (!supabase) return 'retry'
  const callback = new URL(reset ? '/auth/recover' : '/auth/confirm', env.app)
  if (locale === 'hi') callback.searchParams.set('lang', 'hi')

  const result = reset
    ? await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: callback.href })
    : await supabase.auth.resend({
        type: 'signup',
        email: email.data,
        options: { emailRedirectTo: callback.href },
      })

  // Keep the response the same for account-specific failures and successful email requests.
  return result.error && (result.error.status ?? 500) >= 500 ? 'retry' : 'sent'
}
