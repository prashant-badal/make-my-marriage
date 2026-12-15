import { randomUUID } from 'node:crypto'
import express, { type ErrorRequestHandler } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import type { Logger } from 'pino'
import type { Failure, Probe, VerifiedSession } from '@mmm/contracts'
import type {
  AccountProfiles,
  FamilyInvites,
  WeddingEvents,
  WeddingWorkspaces,
} from '@mmm/database'
import { AppError, publicError } from './errors/app-error.js'
import { createSessionVerifier } from './auth/session.js'
import { initialProfile, profileResponse, queryProfile } from './auth/profile.js'
import { weddingRoutes } from './wedding/routes.js'
import type { makeInviteMailer } from './wedding/invite-email.js'

interface Options {
  origin: string
  logger: Logger
  ready: () => Promise<boolean>
  supabase?: { url: string; publishableKey: string } | undefined
  profiles?: AccountProfiles
  workspaces?: WeddingWorkspaces
  familyInvites?: FamilyInvites
  events?: WeddingEvents
  inviteMailer?: ReturnType<typeof makeInviteMailer> | undefined
  inviteWebSecret?: string
}
export function createApp({
  origin,
  logger,
  ready,
  supabase,
  profiles,
  workspaces,
  familyInvites,
  events,
  inviteMailer,
  inviteWebSecret,
}: Options) {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    const supplied = req.get('X-Request-Id')
    const requestId = supplied && /^[\w-]{1,64}$/.test(supplied) ? supplied : randomUUID()
    res.set('X-Request-Id', requestId).set('Cache-Control', 'no-store')
    res.once('finish', () =>
      logger.info({ requestId, method: req.method, status: res.statusCode }, 'Request finished'),
    )
    next()
  })
  app.use(
    helmet(),
    cors({ origin: [origin], exposedHeaders: ['X-Request-Id'] }),
    express.json({ limit: '256kb' }),
  )
  const routes = express.Router()
  const verifySession = createSessionVerifier(supabase)
  routes.use(
    weddingRoutes(
      verifySession,
      profiles,
      workspaces,
      familyInvites,
      inviteMailer,
      inviteWebSecret,
      events,
    ),
  )
  routes.get('/auth/session', async (req, res) => {
    const { issuer, subject } = await verifySession(req.get('Authorization'))
    res.json({ data: { issuer, subject } } satisfies VerifiedSession)
  })
  routes.post('/auth/bootstrap', async (req, res) => {
    const identity = await verifySession(req.get('Authorization'))
    const initial = initialProfile(identity.user)
    const profile = await queryProfile(profiles && (() => profiles.bootstrap(identity, initial)))
    if (!profile) throw new AppError(403, 'FORBIDDEN', 'Account is disabled')
    res.json(profileResponse(profile))
  })
  routes.get('/me', async (req, res) => {
    const identity = await verifySession(req.get('Authorization'))
    const profile = await queryProfile(profiles && (() => profiles.find(identity)))
    if (!profile) throw new AppError(404, 'NOT_FOUND', 'Account profile not found')
    res.json(profileResponse(profile))
  })
  routes.get('/health', (_req, res) => {
    res.json({ data: { status: 'ok' } } satisfies Probe)
  })
  routes.get('/ready', async (_req, res) => {
    if (!(await ready())) throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Database unavailable')
    res.json({ data: { status: 'ready' } } satisfies Probe)
  })
  app.use('/api/v1', routes)
  app.use(() => {
    throw new AppError(404, 'NOT_FOUND', 'Route not found')
  })
  const handleError: ErrorRequestHandler = (err, _req, res, next) => {
    if (res.headersSent) return next(err)
    const { status, code, message } = publicError(err)
    if (code === 'UNAUTHENTICATED') res.set('WWW-Authenticate', 'Bearer')
    const requestId = String(res.getHeader('X-Request-Id'))
    if (status === 500) logger.error({ requestId, code }, 'Unexpected error')
    res.status(status).json({ error: { code, message, requestId } } satisfies Failure)
  }
  app.use(handleError)
  return app
}
