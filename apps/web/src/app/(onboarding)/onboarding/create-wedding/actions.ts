'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { fetchAccountApi } from '../../../../auth/api'
import { authLocale } from '../../../../auth/routes'
import { createAuthClient } from '../../../../auth/supabase'
import { workspaceHref, workspaceSchema } from '../../../../auth/workspaces'
import {
  readWeddingDraft,
  type WeddingField,
  type WeddingPreview,
  weddingFields,
} from './wedding-draft'

export async function previewWedding(form: FormData): Promise<WeddingPreview> {
  const supabase = await createAuthClient(false)
  if (!supabase) return { status: 'signedOut' }

  const { data, error } = await supabase.auth.getUser()
  if (error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500)) {
    return { status: 'unavailable' }
  }
  if (error || !data.user) return { status: 'signedOut' }

  const parsed = readWeddingDraft(form)
  if (parsed.success) return { status: 'ready', wedding: parsed.data }

  const fields: Partial<Record<WeddingField, true>> = {}
  const invalid = parsed.error.flatten().fieldErrors
  for (const field of weddingFields) {
    if (invalid[field]) fields[field] = true
  }
  return { status: 'invalid', fields }
}

export async function saveWedding(form: FormData, key: string, locale: string) {
  const parsed = readWeddingDraft(form)
  if (!parsed.success || !z.uuid().safeParse(key).success) return 'invalid' as const
  const supabase = await createAuthClient(true)
  if (!supabase) return 'unavailable' as const
  const { data, error } = await supabase.auth.getSession()
  if (error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500))
    return 'unavailable' as const
  if (error || !data.session?.access_token) return 'signedOut' as const

  const { brideName, groomName, weddingDate, timezone, venueName, venueAddress, city } = parsed.data
  const response = await fetchAccountApi('/tenants', data.session.access_token, {
    key,
    body: JSON.stringify({
      brideName,
      groomName,
      weddingDate,
      timezone,
      venue: { name: venueName, address: venueAddress, city },
    }),
  })
  if (response?.status === 401) return 'signedOut' as const
  if (response?.status === 403) return 'profileRequired' as const
  if (response?.status === 409) return 'conflict' as const
  if (response?.status === 422) return 'invalid' as const
  if (!response?.ok) return 'unavailable' as const
  const result = z
    .object({ data: workspaceSchema })
    .safeParse(await response.json().catch(() => null))
  if (!result.success) return 'unavailable' as const
  redirect(workspaceHref(result.data.data.id, authLocale(locale)))
}
