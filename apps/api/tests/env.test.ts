import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { readEnv } from '@mmm/config'
import { expect, it, vi } from 'vitest'
import { apiEnv } from '../src/config/env.js'

it('accepts the development example with optional provider settings', () => {
  const example = parseEnv(readFileSync('.env.example', 'utf8'))
  expect(apiEnv.parse(example)).toEqual(apiEnv.parse({}))
  expect(apiEnv.parse(example).SUPABASE_URL).toBe('')
})
it('requires a complete Supabase configuration and checks the project origin', () => {
  const SUPABASE_URL = 'https://project.example'
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'
  expect(apiEnv.safeParse({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY }).success).toBe(true)
  expect(apiEnv.safeParse({ SUPABASE_URL }).success).toBe(false)
  expect(apiEnv.safeParse({ SUPABASE_PUBLISHABLE_KEY }).success).toBe(false)
  expect(
    apiEnv.safeParse({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test' }).success,
  ).toBe(false)
  for (const url of [
    'http://project.example',
    'https://project.example/auth/v1',
    'https://user@project.example',
  ]) {
    expect(apiEnv.safeParse({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY }).success).toBe(false)
  }
})
it('allows an optional invite mailer and validates the sender and app origin', () => {
  const mailer = {
    RESEND_API_KEY: 're_test',
    INVITE_FROM_EMAIL: 'invites@example.test',
    INVITE_APP_URL: 'https://weddings.example.test',
  }
  expect(apiEnv.safeParse(mailer).success).toBe(true)
  expect(apiEnv.safeParse({ ...mailer, INVITE_APP_URL: 'http://localhost:3000' }).success).toBe(
    true,
  )
  expect(
    apiEnv.safeParse({ ...mailer, INVITE_APP_URL: 'https://weddings.example.test/other' }).success,
  ).toBe(false)
  expect(apiEnv.safeParse({ ...mailer, INVITE_FROM_EMAIL: 'not an email' }).success).toBe(false)
  expect(apiEnv.safeParse({ RESEND_API_KEY: 're_test' }).success).toBe(false)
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
