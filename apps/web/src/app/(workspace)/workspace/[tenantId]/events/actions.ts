'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fetchAccountApi } from '../../../../../auth/api'
import { eventDetails, eventsHref } from '../../../../../auth/events'
import { createAuthClient } from '../../../../../auth/supabase'
import { workspaceId } from '../../../../../auth/workspaces'

const operation = z.union([
  z.object({ key: z.uuid() }),
  z.object({ eventId: workspaceId, version: z.int().positive() }),
])

export async function saveEvent(tenantId: string, receivedOperation: unknown, form: FormData) {
  const target = operation.safeParse(receivedOperation)
  if (!target.success || !workspaceId.safeParse(tenantId).success) return 'failed'
  const details = eventDetails.safeParse({
    name: form.get('name'),
    date: form.get('date'),
    time: form.get('time'),
    venue: form.get('venue'),
    group: form.get('group'),
    templateKey: form.get('templateKey') || undefined,
  })
  if (!details.success) return 'invalid'
  const client = await createAuthClient(true)
  const session = await client?.auth.getSession()
  const token = session?.data.session?.access_token
  if (!token) return 'signIn'
  const path = `/tenants/${tenantId}/events` as const
  const body = JSON.stringify(details.data)
  const response =
    'key' in target.data
      ? await fetchAccountApi(path, token, { body, key: target.data.key })
      : await fetchAccountApi(`${path}/${target.data.eventId}`, token, {
          method: 'PATCH',
          body,
          version: target.data.version,
        })
  if (response?.status === 401) return 'signIn'
  if (response?.status === 422) return 'invalid'
  if (response?.status === 409 || response?.status === 404 || response?.status === 403) {
    revalidatePath(eventsHref(tenantId))
    return 'stale'
  }
  if (!response?.ok) return 'failed'
  revalidatePath(eventsHref(tenantId))
  return 'saved'
}
