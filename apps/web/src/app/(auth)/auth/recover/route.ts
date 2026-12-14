import { NextResponse, type NextRequest } from 'next/server'
import {
  authEmailHref,
  authEmailToken,
  emailLinkFailure,
  isMissingEmailVerifier,
} from '../../../../auth/email-link'
import { authHref, authLocale } from '../../../../auth/routes'
import { clearRecoveryCookies, createAuthClient } from '../../../../auth/supabase'
import { env } from '../../../../config/env'

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const locale = authLocale(params.get('lang'))
  const code = params.get('code')
  const token = params.get('token_hash')
  if (!code && authEmailToken(token) && params.get('type') === 'recovery') {
    return NextResponse.redirect(new URL(authEmailHref('recovery', token, locale), env.app))
  }
  const supabase = code ? await createAuthClient(true, 'recovery') : null

  if (supabase && code) {
    let verifiedRecovery = false
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') verifiedRecovery = true
    })
    try {
      const result = await supabase.auth.exchangeCodeForSession(code)
      if (!result.error && result.data.session && verifiedRecovery) {
        return NextResponse.redirect(new URL(authHref('reset', locale), env.app))
      }
      if (result.data.session) await clearRecoveryCookies()
      return NextResponse.redirect(
        new URL(
          emailLinkFailure('recovery', locale, isMissingEmailVerifier(result.error)),
          env.app,
        ),
      )
    } finally {
      subscription.unsubscribe()
    }
  }

  return NextResponse.redirect(new URL(emailLinkFailure('recovery', locale), env.app))
}
