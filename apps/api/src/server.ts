import { pino } from 'pino'
import { readEnv } from '@mmm/config'
import { createDatabase } from '@mmm/database'
import { apiEnv } from './config/env.js'
import { createApp } from './app.js'
import { makeInviteMailer } from './wedding/invite-email.js'
const env = readEnv(apiEnv)
const logger = pino({ level: env.LOG_LEVEL })
const db = createDatabase(env.MONGODB_URI, () => logger.error('MongoDB connection failed'))
if (!env.MONGODB_URI) logger.warn('MongoDB unconfigured. Readiness will return 503.')
const server = createApp({
  origin: env.CORS_ORIGIN,
  logger,
  ready: db.ready,
  profiles: db.profiles,
  workspaces: db.workspaces,
  familyInvites: db.familyInvites,
  events: db.events,
  inviteWebSecret: env.INVITE_WEB_SECRET,
  inviteMailer: env.RESEND_API_KEY
    ? makeInviteMailer({
        apiKey: env.RESEND_API_KEY,
        from: env.INVITE_FROM_EMAIL,
        appUrl: env.INVITE_APP_URL,
      })
    : undefined,
  supabase: env.SUPABASE_URL
    ? { url: env.SUPABASE_URL, publishableKey: env.SUPABASE_PUBLISHABLE_KEY }
    : undefined,
}).listen(env.PORT)
server.once('listening', () => logger.info({ port: env.PORT }, 'Listening'))
void db.connect()
let stopping = false
function stop() {
  if (stopping) return
  stopping = true
  setTimeout(() => process.exit(1), 10000).unref()
  server.close(() => {
    void db.close().catch(() => {
      logger.error('Disconnect failed')
      process.exitCode = 1
    })
  })
}
server.on('error', () => {
  logger.error('HTTP server failed')
  process.exitCode = 1
  stop()
})
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
