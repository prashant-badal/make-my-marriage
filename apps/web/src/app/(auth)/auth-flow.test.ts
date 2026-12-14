import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CookieMethodsServer } from '@supabase/ssr'
import { proxy } from '../../proxy'
import { authEmailLocale } from '../../auth/email-link'
import { previewWedding, saveWedding } from '../(onboarding)/onboarding/create-wedding/actions'
import CreateWedding from '../(onboarding)/onboarding/create-wedding/page'
import { acceptInvitation, makeInvitation } from '../(workspace)/family-actions'
import { authenticate, signOut } from './actions'
import Account from './account/page'
import { GET as confirm } from './auth/confirm/route'
import { GET as readProfile } from './auth/profile/route'
import { GET as recover } from './auth/recover/route'
import { GET as verifySession } from './auth/session/route'
import { completeEmailLink } from './email-link-action'
import { recoverAccount } from './recovery-actions'
import ResetPassword from './reset-password/page'

const { auth, createAuthClient, clearRecoveryCookies, supabaseWithCookies, redirect } = vi.hoisted(
  () => ({
    auth: {
      signUp: vi.fn(),
      signInWithPassword: vi.fn(),
      exchangeCodeForSession: vi.fn(),
      verifyOtp: vi.fn(),
      getUser: vi.fn(),
      getSession: vi.fn(),
      signOut: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      resend: vi.fn(),
      updateUser: vi.fn(),
      onAuthStateChange: vi.fn(),
    },
    createAuthClient: vi.fn(),
    clearRecoveryCookies: vi.fn(),
    supabaseWithCookies: vi.fn(),
    redirect: vi.fn((destination: string) => {
      throw new Error(`Redirect to ${destination}`)
    }),
  }),
)

vi.mock('next/navigation', () => ({ redirect }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
const inviteCookie = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }))
vi.mock('next/headers', () => ({ cookies: async () => inviteCookie }))
vi.mock('../../auth/supabase', () => ({
  createAuthClient,
  clearRecoveryCookies,
  supabaseWithCookies,
}))
vi.mock('../../config/env', () => ({
  env: { app: 'http://localhost:3000', api: 'http://localhost:5000/api/v1' },
}))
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

it('sends a new invite recipient to signup and joins the wedding after confirmation', async () => {
  const token = 'a'.repeat(43)
  auth.getSession.mockResolvedValue({ data: { session: null } })
  vi.stubEnv('INVITE_WEB_SECRET', 'server-only-invite-test-secret')
  const id = '507f1f77bcf86cd799439011'
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ data: { email, next: 'register' } }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockResolvedValueOnce(Response.json({ data: { tenantId: id } }))
  try {
    await expect(acceptInvitation('hi', form({ token }))).rejects.toThrow(
      'Redirect to /create-account?lang=hi',
    )
    expect(inviteCookie.set).toHaveBeenCalledWith(
      'mmm-family-invitation',
      token,
      expect.objectContaining({ httpOnly: true }),
    )
    inviteCookie.get.mockReturnValue({ value: token })
    auth.exchangeCodeForSession.mockResolvedValue({
      data: { session: { access_token: 'account-token' } },
      error: null,
    })
    const response = await callback('code=signup-code&lang=hi')
    expect(response.headers.get('location')).toBe(
      'http://localhost:3000/workspace/' + id + '?lang=hi',
    )
    expect(inviteCookie.delete).toHaveBeenCalledWith('mmm-family-invitation')
  } finally {
    api.mockRestore()
    vi.unstubAllEnvs()
  }
})

it('lets an existing account sign in and accepts the stored invite without a fragment', async () => {
  const token = 'b'.repeat(43)
  vi.stubEnv('INVITE_WEB_SECRET', 'server-only-invite-test-secret')
  auth.getSession.mockResolvedValue({ data: { session: null } })
  const id = '507f1f77bcf86cd799439011'
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ data: { email, next: 'login' } }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockResolvedValueOnce(Response.json({ data: { tenantId: id } }))
  try {
    await expect(acceptInvitation('en', form({ token }))).rejects.toThrow('Redirect to /login')
    inviteCookie.get.mockReturnValue({ value: token })
    auth.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: 'account-token' } },
      error: null,
    })
    await expect(authenticate('login', 'en', null, form())).rejects.toThrow(
      'Redirect to /workspace/' + id,
    )
    expect(api).toHaveBeenCalledWith(
      expect.any(URL),
      expect.objectContaining({ body: JSON.stringify({ token }) }),
    )
    expect(inviteCookie.delete).toHaveBeenCalledWith('mmm-family-invitation')
  } finally {
    api.mockRestore()
    vi.unstubAllEnvs()
  }
})

it('requests a Hindi family email and keeps the API’s invitation link when sending is unconfirmed', async () => {
  const tenantId = '507f1f77bcf86cd799439011'
  const inviteToken = 't'.repeat(43)
  const link = 'https://example.test/family-invite?lang=hi#' + inviteToken
  auth.getSession.mockResolvedValue({ data: { session: { access_token: 'token' } } })
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(
      Response.json({ data: { token: inviteToken, link, delivery: 'unconfirmed' } }),
    )
  try {
    const values = form({
      email: 'relative@example.test',
      group: 'bride',
      role: 'task_manager',
      delivery: 'email',
    })
    await expect(makeInvitation(tenantId, 'hi', values)).resolves.toEqual({
      link,
      delivery: 'unconfirmed',
    })
    expect(api).toHaveBeenCalledExactlyOnceWith(
      new URL('http://localhost:5000/api/v1/tenants/' + tenantId + '/member-invites'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'relative@example.test',
          group: 'bride',
          role: 'task_manager',
          replacePending: false,
          delivery: 'email',
          locale: 'hi',
        }),
      }),
    )
  } finally {
    api.mockRestore()
  }
})

it.each([
  ['INVITE_PENDING', 'pending'],
  ['ALREADY_MEMBER', 'existing'],
] as const)('returns the specific invitation conflict %s', async (code, error) => {
  auth.getSession.mockResolvedValue({ data: { session: { access_token: 'token' } } })
  const api = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ error: { code } }, { status: 409 }))
  try {
    const values = form({ email: 'Relative@example.test', group: 'bride' })
    await expect(makeInvitation('507f1f77bcf86cd799439011', 'en', values)).resolves.toEqual({
      error,
      email: 'relative@example.test',
    })
  } finally {
    api.mockRestore()
  }
})

describe('account profiles', () => {
  it('bootstraps with the new login session before redirecting to the account', async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: 'supa-session-token' } },
      error: null,
    })
    const api = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
    try {
      await expect(authenticate('login', 'en', null, form())).rejects.toThrow(
        'Redirect to /account',
      )
      expect(api).toHaveBeenCalledExactlyOnceWith(
        new URL('http://localhost:5000/api/v1/auth/bootstrap'),
        {
          method: 'POST',
          headers: { Authorization: 'Bearer supa-session-token' },
          cache: 'no-store',
          redirect: 'error',
          signal: expect.any(AbortSignal),
        },
      )
    } finally {
      api.mockRestore()
    }
  })

  it('reads only the signed-in account profile and sends a private response', async () => {
    const data = {
      id: '507f1f77bcf86cd799439011',
      email,
      displayName: 'Priya',
      locale: 'hi',
      version: 1,
    }
    const api = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ data }))
    try {
      auth.getSession.mockResolvedValue({ data: { session: null } })
      expect((await readProfile()).status).toBe(401)
      expect(api).not.toHaveBeenCalled()
      auth.getSession.mockResolvedValue({
        data: { session: { access_token: 'supa-session-token' } },
      })
      const response = await readProfile()
      expect(response.status).toBe(200)
      expect(response.headers.get('Cache-Control')).toBe('private, no-store')
      expect(await response.json()).toEqual({ data })
      expect(api).toHaveBeenCalledExactlyOnceWith(
        new URL('http://localhost:5000/api/v1/me'),
        expect.objectContaining({ headers: { Authorization: 'Bearer supa-session-token' } }),
      )
    } finally {
      api.mockRestore()
    }
  })
})

describe('Express session check', () => {
  it('forwards the account session only on the server and returns a private verification result', async () => {
    auth.getSession.mockResolvedValue({ data: { session: { access_token: 'test-access-token' } } })
    const api = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({
        data: {
          issuer: 'https://test.example/auth/v1',
          subject: '47a3dc73-432a-4e78-9053-7fd567b74907',
        },
      }),
    )
    try {
      const response = await verifySession()
      expect(response.status).toBe(200)
      expect(response.headers.get('Cache-Control')).toBe('private, no-store')
      expect(await response.json()).toEqual({ data: { status: 'verified' } })
      expect(createAuthClient).toHaveBeenCalledWith(true)
      expect(api).toHaveBeenCalledExactlyOnceWith(
        new URL('http://localhost:5000/api/v1/auth/session'),
        {
          headers: { Authorization: 'Bearer test-access-token' },
          cache: 'no-store',
          redirect: 'error',
          signal: expect.any(AbortSignal),
        },
      )
    } finally {
      api.mockRestore()
    }
  })

  it('returns 401 for signed-out and rejected sessions, and 503 for an unavailable API', async () => {
    const api = vi.spyOn(globalThis, 'fetch')
    try {
      auth.getSession.mockResolvedValue({ data: { session: null } })
      expect((await verifySession()).status).toBe(401)
      expect(api).not.toHaveBeenCalled()
      auth.getSession.mockResolvedValue({ data: { session: { access_token: 'test-token' } } })
      api.mockResolvedValueOnce(new Response(null, { status: 401 }))
      expect((await verifySession()).status).toBe(401)
      api.mockRejectedValueOnce(new Error('API down'))
      expect((await verifySession()).status).toBe(503)
    } finally {
      api.mockRestore()
    }
  })
})

describe('wedding onboarding preview', () => {
  it('requires a verified session on the page and on direct form submission', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    const values = new FormData()
    await expect(CreateWedding({ searchParams: Promise.resolve({ lang: 'hi' }) })).rejects.toThrow(
      'Redirect to /login?lang=hi',
    )
    await expect(previewWedding(values)).resolves.toEqual({
      status: 'signedOut',
    })
  })

  it('validates fields and returns only the submitted wedding draft', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null })
    const values = new FormData()
    values.set('brideName', '  Priya  ')
    values.set('groomName', 'Rahul')
    values.set('weddingDate', '2027-02-29')
    values.set('timezone', 'Invalid/Zone')
    values.set('venueName', 'Rambagh Palace')
    values.set('venueAddress', 'Bhawani Singh Road')
    values.set('city', 'Jaipur')
    values.set('ownerUserId', 'ignored')
    await expect(previewWedding(values)).resolves.toEqual({
      status: 'invalid',
      fields: { weddingDate: true, timezone: true },
    })
    values.set('weddingDate', '2028-02-29')
    values.set('timezone', 'Asia/Kolkata')
    await expect(previewWedding(values)).resolves.toEqual({
      status: 'ready',
      wedding: {
        brideName: 'Priya',
        groomName: 'Rahul',
        weddingDate: '2028-02-29',
        timezone: 'Asia/Kolkata',
        venueName: 'Rambagh Palace',
        venueAddress: 'Bhawani Singh Road',
        city: 'Jaipur',
      },
    })
  })

  it('returns a retryable result when session verification is unavailable', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { status: 503 } })
    await expect(previewWedding(new FormData())).resolves.toEqual({
      status: 'unavailable',
    })
  })

  it('preserves a retry key and redirects only after the saved workspace is returned', async () => {
    const key = '33fea1c3-9837-4c2d-9232-44d9119951e0'
    const wedding = {
      brideName: 'Priya',
      groomName: 'Rahul',
      weddingDate: '2028-02-29',
      timezone: 'Asia/Kolkata',
      venue: { name: 'Rambagh Palace', address: 'Bhawani Singh Road', city: 'Jaipur' },
    }
    const details = form({
      ...wedding,
      venue: undefined,
      venueName: wedding.venue.name,
      venueAddress: wedding.venue.address,
      city: wedding.venue.city,
    })
    auth.getSession.mockResolvedValue({ data: { session: { access_token: 'test-access-token' } } })
    const api = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ data: { ...wedding, id: '507f1f77bcf86cd799439011', access: 'owner' } }),
      )
    try {
      await expect(saveWedding(details, key, 'hi')).resolves.toBe('unavailable')
      await expect(saveWedding(details, key, 'hi')).rejects.toThrow(
        'Redirect to /workspace/507f1f77bcf86cd799439011?lang=hi',
      )
      for (const call of api.mock.calls) {
        expect(call[1]).toMatchObject({
          method: 'POST',
          body: JSON.stringify(wedding),
          headers: { Authorization: 'Bearer test-access-token', 'Idempotency-Key': key },
        })
      }
      expect(api).toHaveBeenCalledTimes(2)
    } finally {
      api.mockRestore()
    }
  })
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
  it('uses the signup callback locale only for the expected application route', () => {
    const app = 'http://localhost:3000'
    expect(authEmailLocale(undefined, `${app}/auth/confirm?lang=hi`, 'signup', app)).toBe('hi')
    expect(
      authEmailLocale(undefined, 'https://example.test/auth/confirm?lang=hi', 'signup', app),
    ).toBe('en')
    expect(authEmailLocale(undefined, `${app}/auth/recover?lang=hi`, 'signup', app)).toBe('en')
    expect(authEmailLocale('en', `${app}/auth/confirm?lang=hi`, 'signup', app)).toBe('en')
  })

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

  it('keeps a signup hash unused until the visitor presses Confirm email', async () => {
    const token = 'test_signup_hash_1234'
    auth.verifyOtp.mockResolvedValue({ data: { session: {} }, error: null })
    const response = await callback(`token_hash=${token}&type=signup`)
    expect(auth.verifyOtp).not.toHaveBeenCalled()
    expect(response.headers.get('location')).toBe(
      `http://localhost:3000/auth/email-link?type=signup&token_hash=${token}`,
    )
    await expect(
      completeEmailLink('en', form({ token_hash: token, type: 'signup' })),
    ).rejects.toThrow('Redirect to /account')
    expect(auth.verifyOtp).toHaveBeenCalledWith({ type: 'signup', token_hash: token })
  })

  it('explains when the signup verifier is missing from the browser', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({
      data: { session: null },
      error: { name: 'AuthPKCECodeVerifierMissingError' },
    })
    const response = await callback('code=from-another-browser&lang=hi')
    expect(response.headers.get('location')).toBe(
      'http://localhost:3000/login?lang=hi&error=emailBrowser',
    )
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

describe('account recovery', () => {
  it('exchanges the recovery hash only on confirmation and uses the recovery session', async () => {
    const token = 'test_recovery_hash_1234'
    const request = new NextRequest(
      `http://localhost:3000/auth/recover?type=recovery&token_hash=${token}&lang=hi`,
    )
    const response = await recover(request)
    expect(response.headers.get('location')).toBe(
      `http://localhost:3000/auth/email-link?type=recovery&token_hash=${token}&lang=hi`,
    )
    expect(createAuthClient).not.toHaveBeenCalled()
    auth.verifyOtp
      .mockResolvedValueOnce({ data: { session: {} }, error: null })
      .mockResolvedValueOnce({ data: { session: null }, error: { code: 'otp_expired' } })
    const submitted = form({ type: 'recovery', token_hash: token })
    await expect(completeEmailLink('hi', submitted)).rejects.toThrow(
      'Redirect to /reset-password?lang=hi',
    )
    expect(createAuthClient).toHaveBeenCalledWith(true, 'recovery')
    await expect(completeEmailLink('hi', submitted)).rejects.toThrow(
      'Redirect to /forgot-password?lang=hi&error=recovery',
    )
  })

  it('rejects unknown email types and invalid hashes before contacting Supabase', async () => {
    await expect(
      completeEmailLink('en', form({ type: 'invite', token_hash: 'test_signup_hash_1234' })),
    ).rejects.toThrow('Redirect to /login?error=confirmation')
    await expect(
      completeEmailLink('en', form({ type: 'recovery', token_hash: 'invalid' })),
    ).rejects.toThrow('Redirect to /forgot-password?error=recovery')
    expect(createAuthClient).not.toHaveBeenCalled()
  })
  it('rejects malformed email addresses before calling the provider', async () => {
    for (const mode of ['forgot', 'resend'] as const) {
      await expect(recoverAccount(mode, 'en', null, form({ email: 'bad-address' }))).resolves.toBe(
        'invalid',
      )
    }
    expect(createAuthClient).not.toHaveBeenCalled()
  })

  it('sends reset requests through a separate recovery session', async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null })
    await expect(recoverAccount('forgot', 'hi', null, form())).resolves.toBe('sent')
    expect(clearRecoveryCookies).toHaveBeenCalledOnce()
    expect(createAuthClient).toHaveBeenCalledWith(true, 'recovery')
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(email, {
      redirectTo: 'http://localhost:3000/auth/recover?lang=hi',
    })
  })

  it('resends signup confirmation without disclosing whether the account exists', async () => {
    auth.resend
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { status: 400, code: 'user_not_found' } })
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(recoverAccount('resend', 'en', null, form())).resolves.toBe('sent')
    }
    expect(auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email,
      options: { emailRedirectTo: 'http://localhost:3000/auth/confirm' },
    })
    expect(clearRecoveryCookies).not.toHaveBeenCalled()
  })

  it('discards a non-recovery session returned from the recovery callback', async () => {
    const unsubscribe = vi.fn()
    let notify: (event: string) => void
    auth.onAuthStateChange.mockImplementation((callback: (event: string) => void) => {
      notify = callback
      return { data: { subscription: { unsubscribe } } }
    })
    auth.exchangeCodeForSession
      .mockImplementationOnce(async () => {
        notify('SIGNED_IN')
        return { data: { session: {} }, error: null }
      })
      .mockImplementationOnce(async () => {
        notify('PASSWORD_RECOVERY')
        return { data: { session: {} }, error: null }
      })
    const request = new NextRequest(
      'http://localhost:3000/auth/recover?code=sample-code&lang=hi&next=https://example.test',
    )
    const wrongFlow = await recover(request)
    expect(wrongFlow.headers.get('location')).toBe(
      'http://localhost:3000/forgot-password?lang=hi&error=recovery',
    )
    expect(clearRecoveryCookies).toHaveBeenCalledOnce()
    const recovery = await recover(request)
    expect(recovery.headers.get('location')).toBe('http://localhost:3000/reset-password?lang=hi')
    expect(createAuthClient).toHaveBeenCalledWith(true, 'recovery')
    expect(unsubscribe).toHaveBeenCalledTimes(2)
  })

  it('blocks the reset page and the password action without a valid recovery session', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: { code: 'session_not_found' } })
    await expect(ResetPassword({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'Redirect to /forgot-password?error=recovery',
    )
    await expect(
      recoverAccount('reset', 'en', null, form({ confirmPassword: password })),
    ).resolves.toBe('expired')
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it('updates a matching new password and clears the recovery session', async () => {
    await expect(
      recoverAccount('reset', 'en', null, form({ confirmPassword: 'different-password' })),
    ).resolves.toBe('mismatch')
    expect(createAuthClient).not.toHaveBeenCalled()
    auth.getUser.mockResolvedValue({ data: { user: { id: 'test-user' } }, error: null })
    auth.updateUser.mockResolvedValue({ error: null })
    auth.signOut.mockResolvedValue({ error: null })
    await expect(
      recoverAccount('reset', 'en', null, form({ confirmPassword: password })),
    ).rejects.toThrow('Redirect to /login?notice=password-updated')
    expect(auth.updateUser).toHaveBeenCalledWith({ password })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(clearRecoveryCookies).toHaveBeenCalledOnce()
  })
})
