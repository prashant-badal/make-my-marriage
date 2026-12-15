import { expect, it } from 'vitest'
import { eventStart } from '../src/wedding-events.js'

it('interprets a ceremony in the wedding time zone, including the local date boundary', () => {
  expect(eventStart('2027-02-14', '00:15', 'Asia/Kolkata')?.toISOString()).toBe(
    '2027-02-13T18:45:00.000Z',
  )
})

it('rejects skipped local times and uses the earlier occurrence of a repeated time', () => {
  expect(eventStart('2027-03-14', '02:30', 'America/New_York')).toBeNull()
  expect(eventStart('2027-11-07', '01:30', 'America/New_York')?.toISOString()).toBe(
    '2027-11-07T05:30:00.000Z',
  )
})
