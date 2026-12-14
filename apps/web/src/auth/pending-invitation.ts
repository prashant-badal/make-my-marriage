import { cookies } from 'next/headers'
import { z } from 'zod'
import { env } from '../config/env'
import { authHref, type AuthLocale } from './routes'
import { fetchAccountApi } from './api'
import { workspaceHref, workspaceId } from './workspaces'

export const invitationToken = z.string().regex(/^[\w-]{43}$/)
const cookieName = 'mmm-family-invitation'

export async function pendingInvitation() {
  return invitationToken.safeParse((await cookies()).get(cookieName)?.value).data
}

export async function savePendingInvitation(token: string) {
  const store = await cookies()
  store.set(cookieName, token, {
    httpOnly: true,
    secure: new URL(env.app).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  })
}

export async function clearPendingInvitation(token: string) {
  const store = await cookies()
  if (store.get(cookieName)?.value === token) store.delete(cookieName)
}

export async function invitationAuth(token: string) {
  const response = await fetchAccountApi('/member-invites/continue', undefined, {
    body: JSON.stringify({ token }),
  })
  if (response?.status === 410) return { error: 'expired' as const }
  if (!response?.ok) return { error: 'retry' as const }
  const result = z
    .object({
      data: z.object({
        email: z.email(),
        next: z.enum(['login', 'register']),
      }),
    })
    .safeParse(await response.json().catch(() => null))
  return result.success ? result.data.data : { error: 'retry' as const }
}

export async function pendingInvitationEmail() {
  const token = await pendingInvitation()
  if (!token) return undefined
  const result = await invitationAuth(token)
  return 'email' in result ? result.email : undefined
}

export async function joinInvitation(invite: string, accessToken: string, locale: AuthLocale) {
  const result = await fetchAccountApi('/member-invites/accept', accessToken, {
    body: JSON.stringify({ token: invite }),
  })
  if (result?.status === 401) return { error: 'signIn' as const }
  if (result?.status === 403) return { error: 'wrongEmail' as const }
  if (result?.status === 410) return { error: 'expired' as const }
  if (result?.status === 409) {
    const failure = await result.json().catch(() => null)
    return {
      error: failure?.error?.code === 'QUOTA_EXCEEDED' ? ('full' as const) : ('existing' as const),
    }
  }
  if (!result?.ok) return { error: 'retry' as const }
  const payload = z
    .object({ data: z.object({ tenantId: workspaceId }) })
    .safeParse(await result.json().catch(() => null))
  return payload.success
    ? { href: workspaceHref(payload.data.data.tenantId, locale) }
    : { error: 'retry' as const }
}

export async function accountDestination(locale: AuthLocale, accessToken: string | undefined) {
  const invite = await pendingInvitation()
  if (!invite) return authHref('account', locale)
  if (!accessToken) return authHref('familyInvite', locale)
  const result = await joinInvitation(invite, accessToken, locale)
  if (result.href || result.error === 'expired' || result.error === 'existing')
    await clearPendingInvitation(invite)
  return result.href ?? authHref('familyInvite', locale, result.error)
}
