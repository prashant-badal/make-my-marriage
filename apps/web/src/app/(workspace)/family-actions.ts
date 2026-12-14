'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { fetchAccountApi } from '../../auth/api'
import { familyGroup, familyHref, familyRole } from '../../auth/family'
import { authHref, authLocale } from '../../auth/routes'
import {
  clearPendingInvitation,
  invitationAuth,
  invitationToken,
  joinInvitation,
  pendingInvitation,
  savePendingInvitation,
} from '../../auth/pending-invitation'
import { createAuthClient } from '../../auth/supabase'
import { workspaceId } from '../../auth/workspaces'
import { env } from '../../config/env'

const invitation = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
  group: z.enum(['bride', 'groom', 'common']),
  role: z.enum(['family_member', 'task_manager', 'admin']),
  replacePending: z.boolean(),
  delivery: z.enum(['link', 'email']),
})

type InvitationResult = {
  link?: string
  delivery?: 'link' | 'accepted' | 'unconfirmed' | 'unconfigured'
  error?: 'invalid' | 'signIn' | 'pending' | 'existing' | 'retry'
  email?: string
}

export async function makeInvitation(
  tenantId: string,
  language: string,
  form: FormData,
): Promise<InvitationResult> {
  const input = invitation.safeParse({
    email: form.get('email'),
    group: form.get('group'),
    role: form.get('role') ?? 'family_member',
    replacePending: form.get('replacePending') === 'true',
    delivery: form.get('delivery') ?? 'link',
  })
  if (!input.success || !workspaceId.safeParse(tenantId).success)
    return { error: 'invalid' as const }
  const supabase = await createAuthClient(true)
  const auth = await supabase?.auth.getSession()
  const token = auth?.data.session?.access_token
  if (!token) return { error: 'signIn' as const }
  const locale = authLocale(language)
  const result = await fetchAccountApi(`/tenants/${tenantId}/member-invites`, token, {
    body: JSON.stringify({ ...input.data, locale }),
  })
  if (result?.status === 401) return { error: 'signIn' as const }
  if (result?.status === 422) return { error: 'invalid' as const }
  if (result?.status === 409) {
    const payload = await result.json().catch(() => null)
    if (payload?.error?.code === 'INVITE_PENDING')
      return { error: 'pending' as const, email: input.data.email.toLowerCase() }
    if (payload?.error?.code === 'ALREADY_MEMBER')
      return { error: 'existing' as const, email: input.data.email.toLowerCase() }
  }
  if (!result?.ok) return { error: 'retry' as const }
  revalidatePath(familyHref(tenantId))
  return invitationResult(result, locale)
}

async function invitationResult(result: Response, locale: 'en' | 'hi') {
  const payload = z
    .object({
      data: z.object({
        token: invitationToken,
        delivery: z.enum(['link', 'accepted', 'unconfirmed', 'unconfigured']).default('link'),
        link: z.url({ protocol: /^https?$/ }).optional(),
      }),
    })
    .safeParse(await result.json().catch(() => null))
  if (!payload.success) return { error: 'retry' as const }
  const link = new URL('/family-invite', env.app)
  if (locale === 'hi') link.searchParams.set('lang', 'hi')
  link.hash = payload.data.data.token
  return { link: payload.data.data.link ?? link.href, delivery: payload.data.data.delivery }
}

const command = z.enum(['edit', 'remove', 'resend', 'cancel'])
const access = z.object({ group: familyGroup, role: familyRole })

export async function manageFamily(tenantId: string, language: string, form: FormData) {
  const operation = command.safeParse(form.get('operation'))
  const record = workspaceId.safeParse(form.get('record'))
  if (!operation.success || !record.success || !workspaceId.safeParse(tenantId).success)
    return { error: 'invalid' as const }
  const supabase = await createAuthClient(true)
  const auth = await supabase?.auth.getSession()
  const token = auth?.data.session?.access_token
  if (!token) return { error: 'signIn' as const }
  const locale = authLocale(language)
  const { data: action } = operation
  const parent = `/tenants/${tenantId}` as const
  const path =
    action === 'edit' || action === 'remove'
      ? (`${parent}/members/${record.data}` as const)
      : (`${parent}/member-invites/${record.data}` as const)
  const selection = access.safeParse({ group: form.get('group'), role: form.get('role') })
  if (action === 'edit' && !selection.success) return { error: 'invalid' as const }
  const response =
    action === 'resend'
      ? await fetchAccountApi(`${path}/resend`, token, { body: JSON.stringify({ locale }) })
      : await fetchAccountApi(
          path,
          token,
          action === 'edit'
            ? { method: 'PATCH', body: JSON.stringify(selection.data) }
            : { method: 'DELETE' },
        )
  if (response?.status === 401) return { error: 'signIn' as const }
  if (response?.status === 404) {
    revalidatePath(familyHref(tenantId))
    return { error: 'unavailable' as const }
  }
  if (!response?.ok) return { error: 'retry' as const }
  revalidatePath(familyHref(tenantId))
  if (action === 'resend') return invitationResult(response, locale)
  return { saved: true as const }
}

export async function previewInvitation(form: FormData) {
  const invite = invitationToken.safeParse(form.get('token') || (await pendingInvitation()))
  if (!invite.success) return { error: 'invalid' as const }
  const response = await fetchAccountApi('/member-invites/preview', undefined, {
    body: JSON.stringify({ token: invite.data }),
  })
  if (response?.status === 410) return { error: 'expired' as const }
  if (!response?.ok) return { error: 'retry' as const }
  const result = z
    .object({
      data: z.object({
        bride: z.string(),
        groom: z.string(),
        group: z.enum(['bride', 'groom', 'common']),
        role: z.enum(['family_member', 'task_manager', 'admin']),
        expiresAt: z.iso.datetime(),
        accepted: z.boolean(),
      }),
    })
    .safeParse(await response.json().catch(() => null))
  return result.success ? { details: result.data.data } : { error: 'retry' as const }
}

export async function acceptInvitation(language: string, form: FormData) {
  const locale = authLocale(language)
  const invite = invitationToken.safeParse(form.get('token') || (await pendingInvitation()))
  if (!invite.success) return 'invalid' as const
  const existingAccount = form.get('intent') === 'login'
  const supabase = await createAuthClient(true)
  const auth = await supabase?.auth.getSession()
  const token = auth?.data.session?.access_token
  if (!token || existingAccount) {
    const continuation = await invitationAuth(invite.data)
    if ('error' in continuation) return continuation.error
    await savePendingInvitation(invite.data)
    redirect(authHref(existingAccount ? 'login' : continuation.next, locale))
  }
  const result = await joinInvitation(invite.data, token, locale)
  if (result.error === 'signIn') {
    await savePendingInvitation(invite.data)
    redirect(authHref('login', locale))
  }
  if (result.href || result.error === 'expired' || result.error === 'existing')
    await clearPendingInvitation(invite.data)
  if (result.href) redirect(result.href)
  return result.error
}
