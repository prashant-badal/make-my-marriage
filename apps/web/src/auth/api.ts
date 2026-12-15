import { env } from '../config/env'

export async function fetchAccountApi(
  path:
    | '/auth/session'
    | '/auth/bootstrap'
    | '/me'
    | '/member-invites/accept'
    | '/member-invites/preview'
    | '/member-invites/continue'
    | '/tenants'
    | `/tenants/${string}`,
  token: string | undefined,
  request?: { body?: string; key?: string; method?: 'PATCH' | 'DELETE'; version?: number },
) {
  const api = new URL(env.api)
  if (api.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(api.hostname)) return null
  const inviteSecret = path === '/member-invites/continue' ? process.env.INVITE_WEB_SECRET : null
  if (path === '/member-invites/continue' && !inviteSecret) return null
  api.pathname = api.pathname.replace(/\/$/, '') + path
  api.search = ''
  api.hash = ''

  try {
    return await fetch(api, {
      ...((path === '/auth/bootstrap' || request) && { method: request?.method ?? 'POST' }),
      ...(request?.body && { body: request.body }),
      headers: {
        ...(token && { Authorization: 'Bearer ' + token }),
        ...(inviteSecret && { 'X-Invite-Web-Secret': inviteSecret }),
        ...(request?.body && { 'Content-Type': 'application/json' }),
        ...(request?.key && { 'Idempotency-Key': request.key }),
        ...(request?.version !== undefined && { 'If-Match': '"' + request.version + '"' }),
      },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(request ? 20000 : 7000),
    })
  } catch {
    return null
  }
}

export async function bootstrapAccountProfile(token: string | undefined) {
  if (!token) return
  // Supabase sign-in can succeed while the profile store is temporarily unavailable.
  const response = await fetchAccountApi('/auth/bootstrap', token)
  void response?.body?.cancel().catch(() => {})
}
