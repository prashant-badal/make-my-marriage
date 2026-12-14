import { z } from 'zod'
import type { AuthLocale } from './routes'
import { workspaceId } from './workspaces'

export const familyGroup = z.enum(['bride', 'groom', 'common'])
export const familyRole = z.enum(['family_member', 'task_manager', 'admin'])
const entry = z.object({
  id: workspaceId,
  email: z.string(),
  grants: z.array(z.object({ group: familyGroup, role: familyRole })),
  date: z.iso.datetime().nullable(),
})
export const rosterSchema = z.object({
  data: z.object({ members: z.array(entry.extend({ name: z.string(), owner: z.boolean() })) }),
})
export const pendingSchema = z.object({ data: z.object({ invitations: z.array(entry) }) })
export type Member = z.infer<typeof rosterSchema>['data']['members'][number]
export type Pending = z.infer<typeof pendingSchema>['data']['invitations'][number]

export function familyHref(id: string, locale: AuthLocale = 'en') {
  return '/workspace/' + id + '/family-members' + (locale === 'hi' ? '?lang=hi' : '')
}
