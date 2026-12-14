'use server'

import { redirect } from 'next/navigation'
import { bootstrapAccountProfile } from '../../auth/api'
import { authEmailToken, authEmailType, emailLinkFailure } from '../../auth/email-link'
import { authHref, authLocale } from '../../auth/routes'
import { accountDestination } from '../../auth/pending-invitation'
import { createAuthClient } from '../../auth/supabase'

export async function completeEmailLink(language: string, form: FormData) {
  const locale = authLocale(language)
  const type = authEmailType(form.get('type'))
  const token = form.get('token_hash')
  if (!type || !authEmailToken(token)) redirect(emailLinkFailure(type, locale))

  const recovery = type === 'recovery'
  const supabase = await createAuthClient(true, recovery ? 'recovery' : 'account')
  const result = await supabase?.auth.verifyOtp({ type, token_hash: token })
  if (!result?.data.session || result.error) redirect(emailLinkFailure(type, locale))
  if (!recovery) await bootstrapAccountProfile(result.data.session.access_token)
  redirect(
    recovery
      ? authHref('reset', locale)
      : await accountDestination(locale, result.data.session.access_token),
  )
}
