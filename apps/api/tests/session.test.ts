import { createHmac } from 'node:crypto'
import { pino } from 'pino'
import request from 'supertest'
import { afterEach, expect, it, vi } from 'vitest'
import { createApp } from '../src/app.js'

const supabase = { url: 'https://project.example', publishableKey: 'sb_publishable_test' }
const issuer = supabase.url + '/auth/v1'
const subject = '47a3dc73-432a-4e78-9053-7fd567b74907'
const sessionId = 'a8de365e-b6c4-4b67-9349-b43c3a4d0be9'
const endpoint = '/api/v1/auth/session'
const key = 'test-signing-key'

function token(overrides: Record<string, unknown> = {}, signingKey = key): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const payload = encode({
    iss: issuer,
    sub: subject,
    aud: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 60,
    role: 'authenticated',
    session_id: sessionId,
    ...overrides,
  })
  const unsigned = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + payload
  return unsigned + '.' + createHmac('sha256', signingKey).update(unsigned).digest('base64url')
}

function client(
  settings: typeof supabase | null = supabase,
  options?: Partial<Parameters<typeof createApp>[0]>,
) {
  return request(
    createApp({
      origin: 'http://localhost:3000',
      logger: pino({ level: 'silent' }),
      supabase: settings ?? undefined,
      ready: async () => {
        throw new Error('Session verification must run without MongoDB')
      },
      ...options,
    }),
  )
}

afterEach(() => vi.unstubAllGlobals())

it('queues a family email only for a persisted, authorized email invitation', async () => {
  const inviteToken = 't'.repeat(43)
  const saved = { token: inviteToken, expiresAt: '2026-12-20T12:00:00.000Z' }
  const create = vi.fn().mockResolvedValueOnce(null).mockResolvedValue(saved)
  const inviteMailer = vi.fn().mockResolvedValue({
    delivery: 'accepted',
    link: 'https://example.test/family-invite#' + inviteToken,
  })
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ id: subject, email: 'owner@example.test' })),
  )
  const api = client(supabase, {
    profiles: {
      find: vi.fn().mockResolvedValue({ _id: subject, status: 'active' }),
      bootstrap: vi.fn(),
    },
    familyInvites: {
      create,
      accept: vi.fn(),
      inspect: vi.fn(),
      roster: vi.fn(),
      manageInvitation: vi.fn(),
      manageMember: vi.fn(),
    },
    inviteMailer,
  })
  const path = '/api/v1/tenants/507f1f77bcf86cd799439011/member-invites'
  const payload = { email: 'RECIPIENT@example.test', group: 'bride', locale: 'hi' }
  await api
    .post(path)
    .auth(token(), { type: 'bearer' })
    .send({ ...payload, delivery: 'email' })
    .expect(404)
  await api
    .post(path)
    .auth(token(), { type: 'bearer' })
    .send({ ...payload, delivery: 'link' })
    .expect(201, { data: { ...saved, delivery: 'link' } })
  expect(inviteMailer).not.toHaveBeenCalled()
  await api
    .post(path)
    .auth(token(), { type: 'bearer' })
    .send({ ...payload, delivery: 'email' })
    .expect(201)
  expect(inviteMailer).toHaveBeenCalledExactlyOnceWith('recipient@example.test', inviteToken, 'hi')
  expect(create.mock.invocationCallOrder[2]!).toBeLessThan(
    inviteMailer.mock.invocationCallOrder[0]!,
  )
})

it('returns only the verified Supabase identity and keeps the response private', async () => {
  const bearer = token({ aud: ['authenticated'] })
  const provider = vi.fn(async () => Response.json({ id: subject, email: 'private@example.test' }))
  vi.stubGlobal('fetch', provider)
  await client()
    .get(endpoint)
    .auth(bearer, { type: 'bearer' })
    .expect('Cache-Control', 'no-store')
    .expect(200, { data: { issuer, subject } })
  expect(provider).toHaveBeenCalledExactlyOnceWith(issuer + '/user', {
    headers: { Authorization: 'Bearer ' + bearer, apikey: supabase.publishableKey },
    redirect: 'error',
    signal: expect.any(AbortSignal),
  })
})

it.each<[string, () => string]>([
  ['missing token', () => ''],
  ['malformed token', () => 'not-a-jwt'],
  ['expired token', () => token({ exp: Math.floor(Date.now() / 1000) - 10 })],
  ['wrong issuer', () => token({ iss: 'https://another-project.example/auth/v1' })],
  ['wrong audience', () => token({ aud: 'anon' })],
  ['service role', () => token({ role: 'service_role' })],
  ['missing session ID', () => token({ session_id: undefined })],
  ['anonymous session', () => token({ is_anonymous: true })],
])('rejects %s before contacting Supabase', async (_label, makeToken) => {
  const provider = vi.fn()
  vi.stubGlobal('fetch', provider)
  const result = await client()
    .get(endpoint)
    .set('Authorization', 'Bearer ' + makeToken())
    .set('X-Request-Id', 'session-test')
    .expect('WWW-Authenticate', 'Bearer')
    .expect(401)
  expect(result.body.error).toEqual({
    code: 'UNAUTHENTICATED',
    message: 'A valid session is required',
    requestId: 'session-test',
  })
  expect(provider).not.toHaveBeenCalled()
})

it('rejects a wrong signature with otherwise valid claims', async () => {
  const provider = vi.fn(async (_url: string, options: { headers: { Authorization: string } }) => {
    const [header, payload, signature] = options.headers.Authorization.slice(7).split('.')
    const expected = createHmac('sha256', key)
      .update(header + '.' + payload)
      .digest('base64url')
    return signature === expected
      ? Response.json({ id: subject })
      : new Response(null, { status: 401 })
  })
  vi.stubGlobal('fetch', provider)
  await client()
    .get(endpoint)
    .auth(token({ sub: subject }, 'different-key'), { type: 'bearer' })
    .expect(401)
  await client().get(endpoint).auth(token(), { type: 'bearer' }).expect(200)
  expect(provider).toHaveBeenCalledTimes(2)
})

it('rejects a provider identity that differs from the signed subject', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ id: sessionId })),
  )
  await client().get(endpoint).auth(token(), { type: 'bearer' }).expect(401)
})

it('returns an unavailable response if Supabase is unreachable or unconfigured', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private-provider-error')))
  const unavailable = await client().get(endpoint).auth(token(), { type: 'bearer' }).expect(503)
  expect(unavailable.body.error.code).toBe('SERVICE_UNAVAILABLE')
  expect(unavailable.text).not.toContain('private-provider-error')
  await client(null).get(endpoint).auth(token(), { type: 'bearer' }).expect(503)
})
