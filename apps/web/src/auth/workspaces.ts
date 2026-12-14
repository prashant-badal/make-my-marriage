import { z } from 'zod'
import type { AuthLocale } from './routes'

export const workspaceId = z.string().regex(/^[a-f0-9]{24}$/)
export const workspaceSchema = z.object({
  id: workspaceId,
  access: z.enum(['owner', 'bride', 'groom', 'common']),
  role: z.enum(['family_member', 'task_manager', 'admin']).optional(),
  brideName: z.string(),
  groomName: z.string(),
  weddingDate: z.iso.date(),
  timezone: z.string(),
  venue: z.object({ name: z.string(), address: z.string(), city: z.string() }),
})
export type WeddingWorkspace = z.infer<typeof workspaceSchema>

export function workspaceHref(id: string, locale: AuthLocale) {
  return '/workspace/' + id + (locale === 'hi' ? '?lang=hi' : '')
}
