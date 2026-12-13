export type AuthMode = 'login' | 'register'
export type AuthLocale = 'en' | 'hi'
export type AuthSearchParams = Promise<{ lang?: string | string[]; error?: string | string[] }>
export type AuthResult =
  'invalid' | 'weakPassword' | 'unconfirmed' | 'denied' | 'retry' | 'checkEmail'

export const authRoutes = {
  login: '/login',
  register: '/create-account',
  demo: '/auth-demo',
  account: '/account',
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
