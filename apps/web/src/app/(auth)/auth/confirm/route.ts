import { NextResponse, type NextRequest } from 'next/server'
import { authHref, authLocale } from '../../../../auth/routes'
import { createAuthClient } from '../../../../auth/supabase'
import { env } from '../../../../config/env'

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const locale = authLocale(params.get('lang'))
  const code = params.get('code')
  const token = params.get('token_hash')
  const type = params.get('type')
  const supabase = await createAuthClient(true)

  if (supabase) {
    // The hosted default template returns a PKCE code. Custom templates can send a signup hash.
    const result = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : token && (type === 'email' || type === 'signup')
        ? await supabase.auth.verifyOtp({ type, token_hash: token })
        : null
    if (result?.data.session && !result.error) {
      return NextResponse.redirect(new URL(authHref('account', locale), env.app))
    }
  }

  return NextResponse.redirect(new URL(authHref('login', locale, 'confirmation'), env.app))
}
