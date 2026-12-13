import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CookieMethodsServer } from '@supabase/ssr'
import { proxy } from '../../proxy'
import { authenticate, signOut } from './actions'
import Account from './account/page'
import { GET as confirm } from './auth/confirm/route'

const { auth, createAuthClient, supabaseWithCookies, redirect } = vi.hoisted(() => ({
  auth: {
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    exchangeCodeForSession: vi.fn(),
    verifyOtp: vi.fn(),
    getUser: vi.fn(),
    signOut: vi.fn(),
  },
  createAuthClient: vi.fn(),
  supabaseWithCookies: vi.fn(),
  redirect: vi.fn((destination: string) => {
    throw new Error(`Redirect to ${destination}`)
  }),
}))

vi.mock('next/navigation', () => ({ redirect }))
vi.mock('../../auth/supabase', () => ({ createAuthClient, supabaseWithCookies }))
vi.mock('../../config/env', () => ({ env: { app: 'http://localhost:3000' } }))
vi.mock('./auth-preview', () => ({ AuthPreview: () => null }))

const email = 'priya@example.test'
const password = 'sample-password'

function form(fields: Record<string, string | null | undefined> = {}) {
  const data = new FormData()
  for (const [key, value] of Object.entries({ name: 'Priya', email, password, ...fields })) {
    if (typeof value === 'string') data.set(key, value)
  }
  return data
}

function callback(query: string) {
  return confirm(new NextRequest(`http://localhost:3000/auth/confirm?${query}`))
}

beforeEach(() => {
  vi.resetAllMocks()
  createAuthClient.mockResolvedValue({ auth })
})

describe('server-side form validation', () => {
  it.each([
    { email: null },
    { email: 'not-an-email' },
    { email: `${'a'.repeat(246)}@example.test` },
    { password: null },
    { password: '' },
    { password: 'p'.repeat(1025) },
  ])('rejects invalid credentials before contacting Supabase (%#)', async (fields) => {
    for (const mode of ['login', 'register'] as const) {
      await expect(authenticate(mode, 'en', null, form(fields))).resolves.toBe('invalid')
    }
    expect(createAuthClient).not.toHaveBeenCalled()
  })

  it.each([null, '   ', 'a'.repeat(101)])('rejects an invalid signup name (%#)', async (name) => {
    await expect(authenticate('register', 'en', null, form({ name }))).resolves.toBe('invalid')
    expect(createAuthClient).not.toHaveBeenCalled()
  })

  it('rejects a seven-character signup password and accepts the eight-character boundary', async () => {
    await expect(authenticate('register', 'en', null, form({ password: '1234567' }))).resolves.toBe(
      'weakPassword',
    )
    expect(createAuthClient).not.toHaveBeenCalled()
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null })
    await expect(
      authenticate('register', 'en', null, form({ password: '12345678' })),
    ).resolves.toBe('checkEmail')
  })
})

describe('signup and email confirmation', () => {
  it.each([
    ['weak_password', 422, 'weakPassword'],
    ['user_already_exists', 422, 'denied'],
    ['over_email_send_rate_limit', 429, 'retry'],
  ])('maps the signup error %s (HTTP %i) to %s', async (code, status, feedback) => {
    auth.signUp.mockResolvedValue({ error: { code, status } })
    await expect(authenticate('register', 'en', null, form())).resolves.toBe(feedback)
    expect(redirect).not.toHaveBeenCalled()
  })

  it('sends trimmed signup details and preserves Hindi on confirmation', async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null })
    auth.exchangeCodeForSession.mockResolvedValue({ data: { session: {} }, error: null })

    await expect(
      authenticate('register', 'hi', null, form({ name: ' Priya ', email: ` ${email} ` })),
    ).resolves.toBe('checkEmail')
    expect(auth.signUp).toHaveBeenCalledWith({
      email,
      password,
      options: {
        data: { display_name: 'Priya', locale: 'hi' },
        emailRedirectTo: 'http://localhost:3000/auth/confirm?lang=hi',
      },
    })
    const response = await callback('code=signup-code&lang=hi&next=https://example.test')
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('signup-code')
    expect(response.headers.get('location')).toBe('http://localhost:3000/account?lang=hi')
  })

  it('supports a signup token hash', async () => {
    auth.verifyOtp.mockResolvedValue({ data: { session: {} }, error: null })
    const response = await callback('token_hash=signup-hash&type=signup')
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: 'signup', token_hash: 'signup-hash' })
    expect(response.headers.get('location')).toBe('http://localhost:3000/account')
  })

  it('rejects a replay of a confirmation code after its first exchange', async () => {
    auth.exchangeCodeForSession
      .mockResolvedValueOnce({ data: { session: {} }, error: null })
      .mockResolvedValueOnce({ data: { session: null }, error: { code: 'flow_state_not_found' } })

    const first = await callback('code=single-use')
    const replay = await callback('code=single-use')
    expect(first.headers.get('location')).toBe('http://localhost:3000/account')
    expect(replay.headers.get('location')).toBe('http://localhost:3000/login?error=confirmation')
  })

  it('redirects missing, unsupported, and expired confirmations to login', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { code: 'otp_expired' },
    })
    for (const query of ['', 'token_hash=reset-hash&type=recovery', 'code=expired']) {
      const response = await callback(query)
      expect(response.headers.get('location')).toBe(
        'http://localhost:3000/login?error=confirmation',
      )
    }
    expect(auth.exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('expired')
    expect(auth.verifyOtp).not.toHaveBeenCalled()
  })
})

describe('login, account access, and logout', () => {
  it.each([
    ['invalid_credentials', 400, 'denied'],
    ['email_not_confirmed', 400, 'unconfirmed'],
    ['over_request_rate_limit', 429, 'retry'],
    ['unexpected_failure', 503, 'retry'],
  ])('maps the provider error %s (HTTP %i) to %s', async (code, status, feedback) => {
    auth.signInWithPassword.mockResolvedValue({ error: { code, status } })
    await expect(authenticate('login', 'en', null, form({ name: null }))).resolves.toBe(feedback)
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email, password })
    expect(redirect).not.toHaveBeenCalled()
  })

  it('allows repeat login and logout with no bounce back to the protected page', async () => {
    let signedIn = false
    auth.signInWithPassword.mockImplementation(async () => {
      signedIn = true
      return { data: { session: {} }, error: null }
    })
    auth.getUser.mockImplementation(async () => ({
      data: { user: signedIn ? { id: 'test-user' } : null },
      error: null,
    }))
    auth.signOut.mockImplementation(async () => {
      signedIn = false
      return { error: null }
    })

    const account = () => Account({ searchParams: Promise.resolve({ lang: 'hi' }) })
    await expect(account()).rejects.toThrow('Redirect to /login?lang=hi')
    for (let cycle = 0; cycle < 3; cycle++) {
      await expect(authenticate('login', 'hi', null, form())).rejects.toThrow(
        'Redirect to /account?lang=hi',
      )
      await expect(account()).resolves.toMatchObject({ props: { mode: 'account', locale: 'hi' } })
      await expect(account()).resolves.toMatchObject({ props: { mode: 'account' } })
      await expect(signOut('hi')).rejects.toThrow('Redirect to /login?lang=hi')
      await expect(account()).rejects.toThrow('Redirect to /login?lang=hi')
    }
    expect(auth.signOut).toHaveBeenCalledTimes(3)
    expect(auth.signOut).toHaveBeenLastCalledWith({ scope: 'local' })
  })

  it('returns to the account with an error if logout fails', async () => {
    auth.signOut.mockResolvedValue({ error: { status: 503 } })
    await expect(signOut('en')).rejects.toThrow('Redirect to /account?error=signout')
  })

  it('forwards refreshed session cookies to the account request and the browser', async () => {
    const getClaims = vi.fn()
    supabaseWithCookies.mockImplementation(({ getAll, setAll }: CookieMethodsServer) => {
      getClaims.mockImplementation(async () => {
        expect(await getAll()).toEqual([{ name: 'session', value: 'expired' }])
        await setAll?.(
          [{ name: 'session', value: 'renewed', options: { httpOnly: true, sameSite: 'lax' } }],
          { 'Cache-Control': 'private, no-store' },
        )
      })
      return { auth: { getClaims } }
    })
    const request = new NextRequest('http://localhost:3000/account', {
      headers: { cookie: 'session=expired' },
    })

    const response = await proxy(request)
    expect(getClaims).toHaveBeenCalledTimes(1)
    expect(request.cookies.get('session')?.value).toBe('renewed')
    expect(response.cookies.get('session')).toMatchObject({ value: 'renewed', httpOnly: true })
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})
