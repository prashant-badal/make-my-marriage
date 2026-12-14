import { z } from 'zod'
import { fetchAccountApi } from '../../../../auth/api'
import { createAuthClient } from '../../../../auth/supabase'

const profile = z.object({
  data: z.object({
    id: z.string().regex(/^[0-9a-f]{24}$/),
    email: z.email(),
    displayName: z.string(),
    locale: z.enum(['en', 'hi']),
    version: z.number().int().positive(),
  }),
})

const errors: Record<number, string> = {
  401: 'A valid session is required',
  403: 'Account profile access denied',
  404: 'Account profile not found. Sign in again to set it up.',
  503: 'Account profiles unavailable',
}

function reply(status: number, body: unknown = { error: errors[status] }) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function GET() {
  const supabase = await createAuthClient(true)
  if (!supabase) return reply(503)
  const { data, error } = await supabase.auth.getSession()
  if (error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500))
    return reply(503)
  if (error || !data.session?.access_token) return reply(401)

  const response = await fetchAccountApi('/me', data.session.access_token)
  if (response && Object.hasOwn(errors, response.status)) return reply(response.status)
  if (response?.status !== 200) return reply(503)
  const result = profile.safeParse(await response.json().catch(() => null))
  return result.success ? reply(200, result.data) : reply(503)
}
