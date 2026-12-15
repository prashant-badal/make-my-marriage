import { createHash } from 'node:crypto'
import mongoose, { type Connection, type Types } from 'mongoose'
import type { createWeddingWorkspaces, FamilyGroup } from './wedding-workspaces.js'

type EventInput = {
  name: string
  date: string
  time: string
  venue: string
  group: FamilyGroup
  templateKey?: 'haldi' | 'mehendi' | 'sangeet' | 'ceremony' | 'reception'
}

type EventRecord = {
  tenantId: Types.ObjectId
  groupId: Types.ObjectId
  name: string
  startAt: Date
  endAt: Date
  venue: { name: string }
  templateKey?: EventInput['templateKey']
  visibility: 'private' | 'published'
  status: 'planned' | 'ongoing' | 'completed' | 'cancelled'
  version: number
  creationKey?: string
  creationHash?: string
  createdAt: Date
  updatedAt: Date
}

const options = { timeoutMS: 3000 }
const knownGroups = ['bride', 'groom', 'common'] as const

function calendarFormatter(timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
}

function localFields(formatter: Intl.DateTimeFormat, value: Date) {
  const parts = new Map(formatter.formatToParts(value).map(({ type, value }) => [type, value]))
  return {
    date: `${parts.get('year')?.padStart(4, '0')}-${parts.get('month')}-${parts.get('day')}`,
    time: `${parts.get('hour')}:${parts.get('minute')}`,
  }
}

export function eventStart(date: string, time: string, timeZone: string) {
  const calendar = calendarFormatter(timeZone)
  const wallTime = Date.parse(`${date}T${time}:00Z`)
  if (!Number.isFinite(wallTime)) return null
  // Sample offsets on both sides of a transition. Round-trip to reject skipped local times.
  for (const day of [-1, 0, 1]) {
    const sample = new Date(wallTime + day * 86_400_000)
    const local = localFields(calendar, sample)
    const offset = Date.parse(`${local.date}T${local.time}:00Z`) - sample.getTime()
    const candidate = new Date(wallTime - offset)
    const actual = localFields(calendar, candidate)
    if (actual.date === date && actual.time === time) return candidate
  }
  return null
}

export function createWeddingEvents(
  connection: Connection,
  workspaces: ReturnType<typeof createWeddingWorkspaces>,
) {
  let indexes: Promise<unknown> | undefined

  function collections() {
    if (!connection.db || connection.readyState !== 1) throw new Error('Event store disconnected')
    return {
      events: connection.db.collection<EventRecord>('events'),
      groups: connection.db.collection<{
        tenantId: Types.ObjectId
        key: FamilyGroup
        status: string
      }>('groups'),
    }
  }

  async function scope(userId: Types.ObjectId, id: string, write: boolean) {
    const workspace = await workspaces.find(userId, id)
    if (!workspace || (write && workspace.access !== 'owner')) return null
    const c = collections()
    const tenantId = workspace.wedding._id
    const owner = workspace.access === 'owner'
    const groups = await c.groups
      .find(
        {
          tenantId,
          status: 'active',
          key: { $in: [...knownGroups] },
          ...(!owner && { _id: { $in: workspace.groupIds } }),
        },
        options,
      )
      .toArray()
    if (!owner && !groups.length) return null
    return { ...c, groups, tenantId, owner, timezone: workspace.wedding.timezone }
  }

  function present(
    event: EventRecord & { _id: Types.ObjectId },
    group: FamilyGroup,
    calendar: Intl.DateTimeFormat,
  ) {
    return {
      id: event._id.toHexString(),
      name: event.name,
      group,
      venue: event.venue.name,
      startAt: event.startAt.toISOString(),
      ...localFields(calendar, event.startAt),
      version: event.version,
      ...(event.templateKey && { templateKey: event.templateKey }),
    }
  }

  return {
    async list(userId: Types.ObjectId, id: string) {
      const access = await scope(userId, id, false)
      if (!access) return null
      const calendar = calendarFormatter(access.timezone)
      const groups = new Map(access.groups.map(({ _id, key }) => [_id.toHexString(), key]))
      const records = await access.events
        .find(
          {
            tenantId: access.tenantId,
            groupId: { $in: access.groups.map(({ _id }) => _id) },
          },
          options,
        )
        .sort({ startAt: 1, _id: 1 })
        .toArray()
      return {
        canManage: access.owner,
        timezone: access.timezone,
        groups: knownGroups.filter((key) => access.groups.some((group) => group.key === key)),
        events: records.flatMap((event) => {
          const group = groups.get(event.groupId.toHexString())
          return group ? [present(event, group, calendar)] : []
        }),
      }
    },
    async save(
      userId: Types.ObjectId,
      id: string,
      input: EventInput,
      operation: { key: string } | { eventId: string; version: number },
    ) {
      const access = await scope(userId, id, true)
      if (!access) return { status: 'missing' as const }
      const { events, tenantId, timezone } = access
      const group = access.groups.find(({ key }) => key === input.group)
      const startAt = eventStart(input.date, input.time, timezone)
      if (!group || !startAt) return { status: 'invalid' as const }
      const now = new Date()
      const values = {
        groupId: group._id,
        name: input.name,
        startAt,
        endAt: startAt,
        venue: { name: input.venue },
        updatedAt: now,
      }
      const calendar = calendarFormatter(timezone)
      if ('eventId' in operation) {
        const filter = {
          tenantId,
          _id: new mongoose.Types.ObjectId(operation.eventId),
          groupId: { $in: access.groups.map(({ _id }) => _id) },
        }
        const updated = await events.findOneAndUpdate(
          { ...filter, version: operation.version },
          {
            $set: { ...values, ...(input.templateKey && { templateKey: input.templateKey }) },
            ...(!input.templateKey && { $unset: { templateKey: '' } }),
            $inc: { version: 1 },
          },
          { ...options, returnDocument: 'after' },
        )
        if (!updated) {
          if (await events.findOne(filter, options)) return { status: 'stale' as const }
          return { status: 'missing' as const }
        }
        return { status: 'saved' as const, event: present(updated, group.key, calendar) }
      }

      indexes ??= Promise.all([
        events.createIndex({ tenantId: 1, groupId: 1, startAt: 1 }, { timeoutMS: 5000 }),
        events.createIndex(
          { tenantId: 1, creationKey: 1 },
          {
            unique: true,
            partialFilterExpression: { creationKey: { $type: 'string' } },
            timeoutMS: 5000,
          },
        ),
      ]).catch((error: unknown) => {
        indexes = undefined
        throw error
      })
      await indexes
      const filter = { tenantId, creationKey: operation.key }
      const creationHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
      const record = {
        ...filter,
        ...values,
        creationHash,
        createdAt: now,
        version: 1,
        visibility: 'private' as const,
        status: 'planned' as const,
        ...(input.templateKey && { templateKey: input.templateKey }),
      }
      try {
        const inserted = await events.insertOne(record, options)
        return {
          status: 'created' as const,
          event: present({ ...record, _id: inserted.insertedId }, group.key, calendar),
        }
      } catch (error) {
        if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error
        const existing = await events.findOne(filter, options)
        if (!existing) throw error
        const currentGroup = access.groups.find(({ _id }) => _id.equals(existing.groupId))
        if (!currentGroup) return { status: 'missing' as const }
        if (existing.creationHash !== creationHash) return { status: 'conflict' as const }
        return { status: 'saved' as const, event: present(existing, currentGroup.key, calendar) }
      }
    },
  }
}
