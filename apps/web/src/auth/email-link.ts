import { authHref, authLocale, type AuthLocale } from './routes'

export function authEmailType(value: unknown) {
  return value === 'email' || value === 'signup' || value === 'recovery' ? value : null
}

export function authEmailToken(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{16,256}$/.test(value)
}

export function authEmailHref(type: string, token: string, locale: AuthLocale) {
  const params = new URLSearchParams({ type, token_hash: token })
  if (locale === 'hi') params.set('lang', 'hi')
  return '/auth/email-link?' + params
}

export function authEmailLocale(
  language: unknown,
  redirectTo: unknown,
  type: ReturnType<typeof authEmailType>,
  appUrl: string,
): AuthLocale {
  if (language !== undefined || !type || typeof redirectTo !== 'string') {
    return authLocale(language)
  }
  const callback = URL.parse(redirectTo)
  const expected = new URL(type === 'recovery' ? '/auth/recover' : '/auth/confirm', appUrl)
  if (callback?.origin === expected.origin && callback.pathname === expected.pathname) {
    return authLocale(callback.searchParams.get('lang'))
  }
  return 'en'
}

export function emailLinkFailure(type: string | null, locale: AuthLocale, browser = false) {
  const recovery = type === 'recovery'
  return authHref(
    recovery ? 'forgot' : 'login',
    locale,
    browser ? 'emailBrowser' : recovery ? 'recovery' : 'confirmation',
  )
}

export function isMissingEmailVerifier(error?: { name?: string; code?: string } | null) {
  return (
    error?.name === 'AuthPKCECodeVerifierMissingError' ||
    error?.code === 'pkce_code_verifier_not_found'
  )
}
