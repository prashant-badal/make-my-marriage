import { expect, it } from 'vitest'
import request from 'supertest'
import { pino } from 'pino'
import { createDatabase } from '@mmm/database'
import { createApp } from '../src/app.js'
import type { FamilyInvites } from '@mmm/database'
const origin = 'http://localhost:3000'
const client = (ready = async () => false) =>
  request(createApp({ origin, logger: pino({ level: 'silent' }), ready }))
it('reports liveness independently of Atlas', async () => {
  await client()
    .get('/api/v1/health')
    .set('Origin', origin)
    .expect('Access-Control-Allow-Origin', origin)
    .expect('X-Request-Id', /.+/)
    .expect(200, { data: { status: 'ok' } })
})
it('reports missing MongoDB', async () => {
  const db = createDatabase('', () => {})
  await db.connect()
  const response = await client(db.ready).get('/api/v1/ready').expect(503)
  expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE')
  await db.close()
})
it('returns ready after a successful probe', async () => {
  await client(async () => true)
    .get('/api/v1/ready')
    .expect(200, { data: { status: 'ready' } })
})
it('correlates unknown routes', async () => {
  await client()
    .get('/unknown')
    .set('X-Request-Id', 'req_123')
    .expect(404, { error: { requestId: 'req_123', code: 'NOT_FOUND', message: 'Route not found' } })
})
it('hides internal failures', async () => {
  const r = await client(async () => {
    throw Error('private')
  })
    .get('/api/v1/ready')
    .expect(500)
  expect(r.text).not.toContain('private')
  expect(r.body.error.code).toBe('INTERNAL_ERROR')
})
it('rejects malformed and oversized JSON', async () => {
  await client().post('/').type('json').send('{').expect(400)
  await client()
    .post('/')
    .send({ text: 'x'.repeat(262144) })
    .expect(413)
})
it('replaces malformed identifiers and correlates parser errors without echoing the body', async () => {
  const response = await client()
    .post('/')
    .type('json')
    .set('X-Request-Id', 'invalid id')
    .send('{"private":')
    .expect(400)
  expect(response.headers['x-request-id']).toMatch(/^[a-f0-9-]{36}$/)
  expect(response.body.error).toEqual({
    requestId: response.headers['x-request-id'],
    code: 'INVALID_REQUEST',
    message: 'Invalid request',
  })
})
it('sets security headers and never grants CORS to an unrelated origin', async () => {
  const response = await client()
    .get('/api/v1/health')
    .set('Origin', 'https://other.invalid')
    .expect('X-Content-Type-Options', 'nosniff')
    .expect('X-Frame-Options', 'SAMEORIGIN')
    .expect('Content-Security-Policy', /default-src/)
    .expect('Cache-Control', 'no-store')
    .expect(200)
  expect(response.headers).not.toHaveProperty('access-control-allow-origin')
  expect(response.headers).not.toHaveProperty('x-powered-by')
})
it('handles the configured frontend preflight', async () => {
  await client()
    .options('/api/v1/health')
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'GET')
    .set('Access-Control-Request-Headers', 'X-Request-Id')
    .expect('Access-Control-Allow-Origin', origin)
    .expect('Access-Control-Allow-Headers', /X-Request-Id/i)
    .expect(204)
})
it('keeps sensitive request and error data out of both responses and logs', async () => {
  const lines: string[] = []
  const logger = pino(
    { level: 'info' },
    {
      write: (line: string) => {
        lines.push(line)
      },
    },
  )
  const app = createApp({
    origin,
    logger,
    ready: async () => {
      throw new Error('private-driver-message')
    },
  })
  const response = await request(app)
    .get('/api/v1/ready?token=private-query')
    .set('Authorization', 'Bearer private-token')
    .set('X-Request-Id', 'req_test')
    .expect(500)
  expect(response.body).toEqual({
    error: { requestId: 'req_test', code: 'INTERNAL_ERROR', message: 'Internal server error' },
  })
  expect(lines.join('')).toContain('req_test')
  expect(lines.join('')).not.toMatch(/private-|stack/)
})

it('requires the private web credential for invite continuation and scopes it to a token', async () => {
  const token = 'a'.repeat(43)
  const secret = 'server-only-invite-secret-for-tests'
  const app = createApp({
    origin,
    logger: pino({ level: 'silent' }),
    ready: async () => false,
    inviteWebSecret: secret,
    familyInvites: {
      inspect: async (provided, forAuth) => {
        if (provided !== token) return null
        return forAuth
          ? { email: 'relative@example.test', next: 'login' }
          : {
              bride: 'A',
              groom: 'B',
              group: 'bride',
              role: 'family_member',
              expiresAt: '2027-01-01T00:00:00.000Z',
              accepted: false,
            }
      },
    } as FamilyInvites,
  })
  await request(app).post('/api/v1/member-invites/continue').send({ token }).expect(404)
  await request(app)
    .post('/api/v1/member-invites/continue')
    .set('X-Invite-Web-Secret', secret)
    .send({ email: 'relative@example.test' })
    .expect(422)
  await request(app)
    .post('/api/v1/member-invites/continue')
    .set('X-Invite-Web-Secret', secret)
    .send({ token })
    .expect(200, { data: { email: 'relative@example.test', next: 'login' } })
  const preview = await request(app)
    .post('/api/v1/member-invites/preview')
    .send({ token })
    .expect(200)
  expect(preview.body.data).not.toHaveProperty('email')
  expect(preview.body.data).not.toHaveProperty('next')
  await request(app)
    .post('/api/v1/member-invites/preview')
    .send({ token: 'b'.repeat(43) })
    .expect(410)
})
