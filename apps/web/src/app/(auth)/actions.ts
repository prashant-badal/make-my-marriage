'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { bootstrapAccountProfile } from '../../auth/api'
import { accountDestination } from '../../auth/pending-invitation'
import { authHref, authLocale, type AuthMode, type AuthResult } from '../../auth/routes'
import { createAuthClient } from '../../auth/supabase'
import { env } from '../../config/env'

const credentials = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  password: z.string().min(1).max(1024),
})
const displayName = z.string().trim().min(1).max(100)

export async function authenticate(
  mode: AuthMode,
  language: string,
  _previous: AuthResult | null,
  form: FormData,
): Promise<AuthResult> {
  if (mode !== 'login' && mode !== 'register') return 'invalid'
  const locale = authLocale(language)
  const registration = mode === 'register'
  const parsed = credentials.safeParse({ email: form.get('email'), password: form.get('password') })
  const name = displayName.safeParse(form.get('name'))
  if (!parsed.success || (registration && !name.success)) return 'invalid'
  if (registration && parsed.data.password.length < 8) return 'weakPassword'

  const supabase = await createAuthClient(true)
  if (!supabase) return 'retry'

  const confirm = new URL('/auth/confirm', env.app)
  if (locale === 'hi') confirm.searchParams.set('lang', 'hi')

  const result = registration
    ? await supabase.auth.signUp({
        ...parsed.data,
        options: {
          data: { display_name: name.data, locale },
          emailRedirectTo: confirm.href,
        },
      })
    : await supabase.auth.signInWithPassword(parsed.data)

  if (result.error) {
    if (result.error.code === 'email_not_confirmed') return 'unconfirmed'
    if (result.error.code === 'weak_password') return 'weakPassword'
    if (result.error.status === 429 || (result.error.status ?? 0) >= 500) return 'retry'
    return 'denied'
  }
  if (result.data.session) {
    await bootstrapAccountProfile(result.data.session.access_token)
    redirect(await accountDestination(locale, result.data.session.access_token))
  }
  return registration ? 'checkEmail' : 'denied'
}

export async function signOut(language: string) {
  const locale = authLocale(language)
  const supabase = await createAuthClient(true)
  const result = await supabase?.auth.signOut({ scope: 'local' })
  if (result?.error) redirect(authHref('account', locale, 'signout'))
  redirect(authHref('login', locale))
}
