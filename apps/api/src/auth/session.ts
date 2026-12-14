import type { VerifiedSession } from '@mmm/contracts'
import { z } from 'zod'
import { AppError } from '../errors/app-error.js'

interface SupabaseSettings {
  url: string
  publishableKey: string
}

const claimsSchema = z.object({
  iss: z.string(),
  sub: z.uuid(),
  aud: z.union([z.string(), z.array(z.string())]),
  exp: z.number().int(),
  role: z.literal('authenticated'),
  session_id: z.uuid(),
  is_anonymous: z.literal(false).optional(),
})
const userSchema = z.object({
  id: z.uuid(),
  is_anonymous: z.literal(false).optional(),
  email: z.unknown().optional(),
  email_confirmed_at: z.unknown().optional(),
  user_metadata: z.record(z.string(), z.unknown()).optional(),
})

function readClaims(payload: string) {
  try {
    const claims = claimsSchema.safeParse(JSON.parse(Buffer.from(payload, 'base64url').toString()))
    return claims.success ? claims.data : null
  } catch {
    return null
  }
}

const unavailable = () =>
  new AppError(503, 'SERVICE_UNAVAILABLE', 'Session verification unavailable')
const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'A valid session is required')

export function createSessionVerifier(settings?: SupabaseSettings) {
  const issuer = settings && new URL('/auth/v1', settings.url).href
  const userUrl = issuer && issuer + '/user'

  return async (
    authorization: string | undefined,
  ): Promise<VerifiedSession['data'] & { user: z.infer<typeof userSchema> }> => {
    const jwt = authorization?.match(/^Bearer ([\w-]+\.([\w-]+)\.[\w-]+)$/i)
    if (!jwt || !jwt[1] || !jwt[2]) throw unauthenticated()
    if (!settings || !issuer || !userUrl) throw unavailable()

    const claims = readClaims(jwt[2])
    if (
      !claims ||
      claims.iss !== issuer ||
      !(Array.isArray(claims.aud) ? claims.aud : [claims.aud]).includes('authenticated') ||
      claims.exp <= Date.now() / 1000
    )
      throw unauthenticated()

    // The decoded payload only prefilters tokens. Supabase verifies the original signature.
    const verification = await fetch(userUrl, {
      headers: { apikey: settings.publishableKey, Authorization: 'Bearer ' + jwt[1] },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    }).catch(() => {
      throw unavailable()
    })
    if (verification.status !== 200) {
      void verification.body?.cancel().catch(() => {})
      if ([400, 401, 403].includes(verification.status)) throw unauthenticated()
      throw unavailable()
    }

    const user = userSchema.safeParse(await verification.json().catch(() => null))
    if (!user.success || user.data.id !== claims.sub || claims.exp <= Date.now() / 1000)
      throw unauthenticated()

    return { issuer, subject: user.data.id, user: user.data }
  }
}
