import { z } from 'zod'
import { fetchAccountApi } from '../../../../auth/api'
import { createAuthClient } from '../../../../auth/supabase'

const responseHeaders = { 'Cache-Control': 'private, no-store' }
const verifiedSession = z.object({ data: z.object({ issuer: z.url(), subject: z.uuid() }) })

function unavailable() {
  return Response.json(
    { error: 'Session verification unavailable' },
    {
      status: 503,
      headers: responseHeaders,
    },
  )
}

function unauthenticated() {
  return Response.json(
    { error: 'A valid session is required' },
    {
      status: 401,
      headers: responseHeaders,
    },
  )
}

export async function GET() {
  const supabase = await createAuthClient(true)
  if (!supabase) return unavailable()

  // The cookie session supplies the bearer token. Express makes the trust decision.
  const { data, error } = await supabase.auth.getSession()
  if (error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500))
    return unavailable()
  if (error || !data.session?.access_token) return unauthenticated()

  try {
    const response = await fetchAccountApi('/auth/session', data.session.access_token)
    if (response?.status === 401) return unauthenticated()
    if (response?.status !== 200 || !verifiedSession.safeParse(await response.json()).success)
      return unavailable()
    return Response.json({ data: { status: 'verified' } }, { headers: responseHeaders })
  } catch {
    return unavailable()
  }
}
