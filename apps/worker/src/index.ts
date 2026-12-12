import { runtime, readEnv } from '@mmm/config'
import { pino } from 'pino'
const env = readEnv(runtime)
const logger = pino({ level: env.LOG_LEVEL })
logger.info('Worker idle. No jobs registered.')
// Keep the independent process alive until Agenda owns the event loop.
const idle = setInterval(() => logger.trace('Idle'), 60000)
function stop() {
  clearInterval(idle)
  logger.info('Worker stopped')
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
