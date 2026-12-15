import { z } from 'zod'
import { familyGroup } from './family'
import type { AuthLocale } from './routes'
import { workspaceId } from './workspaces'

const eventText = z.string().trim().min(1).max(160)
export const ceremony = z.enum(['haldi', 'mehendi', 'sangeet', 'ceremony', 'reception'])
export const eventDetails = z.object({
  name: eventText,
  date: z.iso.date(),
  time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  venue: eventText,
  group: familyGroup,
  templateKey: ceremony.optional(),
})
const eventSchema = eventDetails.extend({
  id: workspaceId,
  startAt: z.iso.datetime(),
  version: z.int().positive(),
})
export const scheduleSchema = z.object({
  data: z.object({
    canManage: z.boolean(),
    timezone: z.string(),
    groups: z.array(familyGroup),
    events: z.array(eventSchema),
  }),
})
export type WeddingEvent = z.infer<typeof eventSchema>
export type WeddingSchedule = z.infer<typeof scheduleSchema>['data']

export function eventsHref(id: string, locale: AuthLocale = 'en') {
  return '/workspace/' + id + '/events' + (locale === 'hi' ? '?lang=hi' : '')
}
