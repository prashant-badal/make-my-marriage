import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { runtime } from '@mmm/config'
import { expect, it } from 'vitest'

it('checks worker settings without requiring a database', () => {
  const example = parseEnv(readFileSync('.env.example', 'utf8'))
  expect(runtime.parse(example)).toEqual({ NODE_ENV: 'development', LOG_LEVEL: 'info' })
  expect(runtime.safeParse({ LOG_LEVEL: 'unknown' }).success).toBe(false)
  expect(runtime.safeParse({ NODE_ENV: 'staging' }).success).toBe(false)
})

it.each(['SIGINT', 'SIGTERM'])(
  'starts idle and drains on %s',
  (signal) => {
    // Emit inside a child so Windows exercises Node handlers without killing the test runner.
    const logs = execFileSync(
      process.execPath,
      [
        '--import',
        'tsx',
        '--input-type=module',
        '-e',
        "await import('./src/index.ts'); process.emit(process.argv[1])",
        signal,
      ],
      {
        env: { ...process.env, NODE_ENV: 'production', LOG_LEVEL: 'info', MONGODB_URI: '' },
        encoding: 'utf8',
        timeout: 15000,
      },
    )
    expect(
      logs
        .trim()
        .split(/\r?\n/)
        .map((line) => JSON.parse(line).msg),
    ).toEqual(['Worker idle. No jobs registered.', 'Worker stopped'])
  },
  20000,
)
