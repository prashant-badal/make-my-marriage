export type AuthMode = 'login' | 'register'
export type AuthLocale = 'en' | 'hi'
export type AuthSearchParams = Promise<{
  lang?: string | string[]
  error?: string | string[]
  notice?: string | string[]
}>
export type AuthResult =
  'invalid' | 'weakPassword' | 'unconfirmed' | 'denied' | 'retry' | 'checkEmail'
export type RecoveryMode = 'forgot' | 'resend' | 'reset'
export type RecoveryResult = 'invalid' | 'weakPassword' | 'mismatch' | 'expired' | 'retry' | 'sent'

export const authRoutes = {
  login: '/login',
  register: '/create-account',
  demo: '/auth-demo',
  account: '/account',
  familyInvite: '/family-invite',
  createWedding: '/onboarding/create-wedding',
  forgot: '/forgot-password',
  resend: '/resend-confirmation',
  reset: '/reset-password',
  emailLink: '/auth/email-link',
} as const

export function authLocale(value: unknown): AuthLocale {
  return value === 'hi' ? 'hi' : 'en'
}

export function authHref(page: keyof typeof authRoutes, locale: AuthLocale, error?: string) {
  const params = new URLSearchParams()
  if (locale === 'hi') params.set('lang', 'hi')
  if (error) params.set('error', error)
  return authRoutes[page] + (params.size ? '?' + params : '')
}
