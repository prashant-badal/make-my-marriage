import { z } from 'zod'

export const weddingTimeZones = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Europe/London',
  'America/New_York',
] as const

export const weddingFields = [
  'brideName',
  'groomName',
  'weddingDate',
  'timezone',
  'venueName',
  'venueAddress',
  'city',
] as const

export type WeddingField = (typeof weddingFields)[number]
export type WeddingValues = Record<WeddingField, string>

const textField = z.string().trim().min(1).max(160)
const weddingDraft = z.object({
  brideName: textField,
  groomName: textField,
  weddingDate: z.iso.date(),
  timezone: z.enum(weddingTimeZones),
  venueName: textField,
  venueAddress: textField,
  city: textField,
})

export type WeddingDraft = z.infer<typeof weddingDraft>
export type WeddingPreview =
  | { status: 'idle' | 'unavailable' | 'signedOut' }
  | { status: 'invalid'; fields: Partial<Record<WeddingField, true>> }
  | { status: 'ready'; wedding: WeddingDraft }

export function readWeddingDraft(form: FormData) {
  return weddingDraft.safeParse({
    brideName: form.get('brideName'),
    groomName: form.get('groomName'),
    weddingDate: form.get('weddingDate'),
    timezone: form.get('timezone'),
    venueName: form.get('venueName'),
    venueAddress: form.get('venueAddress'),
    city: form.get('city'),
  })
}
