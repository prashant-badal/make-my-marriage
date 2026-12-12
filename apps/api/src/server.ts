import { pino } from 'pino'
import { readEnv } from '@mmm/config'
import { createDatabase } from '@mmm/database'
import { apiEnv } from './config/env.js'
import { createApp } from './app.js'
const env = readEnv(apiEnv)
const logger = pino({ level: env.LOG_LEVEL })
const db = createDatabase(env.MONGODB_URI, () => logger.error('MongoDB connection failed'))
if (!env.MONGODB_URI) logger.warn('MongoDB unconfigured. Readiness will return 503.')
const server = createApp({ origin: env.CORS_ORIGIN, logger, ready: db.ready }).listen(env.PORT)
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
