import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { readEnv } from '@mmm/config'
import { expect, it, vi } from 'vitest'
import { apiEnv } from '../src/config/env.js'

it('accepts the development example and strips unused provider variables', () => {
  const example = parseEnv(readFileSync('.env.example', 'utf8'))
  expect(apiEnv.parse(example)).toEqual(apiEnv.parse({}))
  expect(apiEnv.parse(example)).not.toHaveProperty('SUPABASE_URL')
})
it.each(['0', '-1', '1e3', '65536', 'abc', ''])('rejects invalid PORT %j', (PORT) => {
  expect(apiEnv.safeParse({ PORT }).success).toBe(false)
})
it.each(['*', 'not a url', 'https://example.org/path', 'https://example.org:3000/'])(
  'rejects non-origin %j',
  (CORS_ORIGIN) => {
    expect(apiEnv.safeParse({ CORS_ORIGIN }).success).toBe(false)
  },
)
it.each(['https://example.org', 'mongodb:///', 'mongodb://localhost /db', 'mongodb+srv://'])(
  'rejects malformed database configuration %#',
  (MONGODB_URI) => {
    expect(apiEnv.safeParse({ MONGODB_URI }).success).toBe(false)
  },
)
it('requires a MongoDB URI in production without making a connection', () => {
  const production = { NODE_ENV: 'production' }
  expect(apiEnv.safeParse(production).success).toBe(false)
  expect(apiEnv.safeParse({ ...production, MONGODB_URI: '   ' }).success).toBe(false)
  expect(
    apiEnv.safeParse({ ...production, MONGODB_URI: 'mongodb+srv://cluster.invalid/test' }).success,
  ).toBe(true)
})
it('reports field names only when shared configuration validation fails', () => {
  vi.stubEnv('MONGODB_URI', 'invalid-private-setting')
  try {
    expect(() => readEnv(apiEnv)).toThrow(/^Invalid environment settings: MONGODB_URI$/)
  } finally {
    vi.unstubAllEnvs()
  }
})
