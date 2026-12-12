import { randomUUID } from 'node:crypto'
import express, { type ErrorRequestHandler } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import type { Logger } from 'pino'
import type { Failure, Probe } from '@mmm/contracts'
import { AppError, publicError } from './errors/app-error.js'

interface Options {
  origin: string
  logger: Logger
  ready: () => Promise<boolean>
}
export function createApp({ origin, logger, ready }: Options) {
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
    const requestId = String(res.getHeader('X-Request-Id'))
    if (status === 500) logger.error({ requestId, code }, 'Unexpected error')
    res.status(status).json({ error: { code, message, requestId } } satisfies Failure)
  }
  app.use(handleError)
  return app
}
