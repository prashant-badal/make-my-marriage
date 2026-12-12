import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { expect, it } from 'vitest'
import { publicEnv } from './env'

it('accepts the web example without requiring future providers or exposing private fields', () => {
  const example = parseEnv(readFileSync('.env.example', 'utf8'))
  expect(
    publicEnv.parse({
      name: example.NEXT_PUBLIC_APP_NAME,
      app: example.NEXT_PUBLIC_APP_URL,
      api: example.NEXT_PUBLIC_API_URL,
      MONGODB_URI: 'private-setting',
    }),
  ).toEqual(publicEnv.parse({}))
})
it.each([
  { app: 'file:///tmp' },
  { api: 'broken' },
  { app: 'https://user@example.org' },
  { name: '  ' },
])('rejects invalid public settings %#', (settings) => {
  expect(publicEnv.safeParse(settings).success).toBe(false)
})
