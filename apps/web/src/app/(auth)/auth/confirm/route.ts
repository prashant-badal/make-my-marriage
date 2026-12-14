import { NextResponse, type NextRequest } from 'next/server'
import { bootstrapAccountProfile } from '../../../../auth/api'
import {
  authEmailHref,
  authEmailToken,
  emailLinkFailure,
  isMissingEmailVerifier,
} from '../../../../auth/email-link'
import { accountDestination } from '../../../../auth/pending-invitation'
import { authLocale } from '../../../../auth/routes'
import { createAuthClient } from '../../../../auth/supabase'
import { env } from '../../../../config/env'

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const locale = authLocale(params.get('lang'))
  const code = params.get('code')
  const token = params.get('token_hash')
  const type = params.get('type')
  if (!code && authEmailToken(token) && (type === 'email' || type === 'signup')) {
    return NextResponse.redirect(new URL(authEmailHref(type, token, locale), env.app))
  }
  if (code) {
    const supabase = await createAuthClient(true)
    const result = await supabase?.auth.exchangeCodeForSession(code)
    if (result?.data.session && !result.error) {
      await bootstrapAccountProfile(result.data.session.access_token)
      return NextResponse.redirect(
        new URL(await accountDestination(locale, result.data.session.access_token), env.app),
      )
    }
    return NextResponse.redirect(
      new URL(emailLinkFailure('signup', locale, isMissingEmailVerifier(result?.error)), env.app),
    )
  }

  return NextResponse.redirect(new URL(emailLinkFailure('signup', locale), env.app))
}
