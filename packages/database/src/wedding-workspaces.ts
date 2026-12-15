import { createHash } from 'node:crypto'
import mongoose, { type Connection, type Types } from 'mongoose'

export interface WeddingInput {
  brideName: string
  groomName: string
  weddingDate: string
  timezone: string
  venue: { name: string; address: string; city: string }
}

export interface StoredWedding extends Omit<WeddingInput, 'weddingDate' | 'venue'> {
  _id: Types.ObjectId
  ownerUserId: Types.ObjectId
  weddingDate: Date
  venue: { name: string; address: string; city?: string }
  status: 'setup' | 'active' | 'archived' | 'deleting'
  creationKey: string
  creationHash: string
}
export type FamilyGroup = 'bride' | 'groom' | 'common'
export type WeddingAccess = 'owner' | FamilyGroup
export const familyRoles = ['family_member', 'task_manager', 'admin'] as const
export type FamilyRole = (typeof familyRoles)[number]
export const isFamilyRole = (role: string): role is FamilyRole =>
  familyRoles.some((allowed) => allowed === role)
export interface WeddingMembership {
  userId: Types.ObjectId
  tenantId: Types.ObjectId
  status: 'active' | 'revoked'
  groupGrants: { groupId: Types.ObjectId; role: string; permissions: string[] }[]
}

const liveStatuses = ['setup', 'active'] as const
const groups = [
  { key: 'bride', label: 'Bride' },
  { key: 'groom', label: 'Groom' },
  { key: 'common', label: 'Common' },
] as const

export function createWeddingWorkspaces(connection: Connection) {
  let indexes: Promise<unknown> | undefined

  function collections() {
    if (!connection.db || connection.readyState !== 1)
      throw new Error('Workspace store disconnected')
    const db = connection.db
    return {
      tenants: db.collection<StoredWedding>('tenants'),
      memberships: db.collection<WeddingMembership>('memberships'),
      groups: db.collection('groups'),
      entitlements: db.collection('entitlements'),
      storage: db.collection('storage_usage'),
      funds: db.collection('funds'),
    }
  }

  async function accessible(userId: Types.ObjectId, tenantId?: Types.ObjectId) {
    const c = collections()
    const options = { timeoutMS: 3000 }
    const members = await c.memberships
      .find({ userId, status: 'active', ...(tenantId && { tenantId }) }, options)
      .toArray()
    if (!members.length) return []
    const byTenant = new Map(members.map((member) => [member.tenantId.toHexString(), member]))
    const groupIds = members.flatMap((member) =>
      member.groupGrants.filter((grant) => isFamilyRole(grant.role)).map((grant) => grant.groupId),
    )
    const [weddings, activeGroups] = await Promise.all([
      c.tenants
        .find(
          {
            _id: { $in: members.map((member) => member.tenantId) },
            status: { $in: [...liveStatuses] },
          },
          options,
        )
        .sort({ _id: -1 })
        .toArray(),
      c.groups.find({ _id: { $in: groupIds }, status: 'active' }, options).toArray(),
    ])
    const byGroup = new Map(activeGroups.map((group) => [group._id.toHexString(), group]))
    return weddings.flatMap(
      (
        wedding,
      ): {
        wedding: StoredWedding
        access: WeddingAccess
        role?: FamilyRole
        groupIds: Types.ObjectId[]
      }[] => {
        const member = byTenant.get(wedding._id.toHexString())
        if (!member) return []
        if (
          wedding.ownerUserId.equals(userId) &&
          member.groupGrants.some((grant) => grant.role === 'tenant_owner')
        )
          return [{ wedding, access: 'owner', groupIds: [] }]
        const scopes = member.groupGrants.flatMap((grant) => {
          const group = byGroup.get(grant.groupId.toHexString())
          if (!isFamilyRole(grant.role) || !group?.tenantId.equals(wedding._id)) return []
          const side = groups.find(({ key }) => key === group.key)
          return side ? [{ access: side.key, role: grant.role, groupId: grant.groupId }] : []
        })
        const scope = scopes[0]
        return scope
          ? [
              {
                wedding,
                access: scope.access,
                role: scope.role,
                groupIds: scopes.map(({ groupId }) => groupId),
              },
            ]
          : []
      },
    )
  }

  return {
    async create(ownerUserId: Types.ObjectId, creationKey: string, input: WeddingInput) {
      const c = collections()
      const options = { unique: true, timeoutMS: 5000 }
      indexes ??= Promise.all([
        c.tenants.createIndex({ ownerUserId: 1, status: 1 }, { timeoutMS: 5000 }),
        c.tenants.createIndex(
          { ownerUserId: 1, creationKey: 1 },
          {
            ...options,
            partialFilterExpression: { creationKey: { $type: 'string' } },
          },
        ),
        c.groups.createIndex({ tenantId: 1, key: 1 }, options),
        c.memberships.createIndex({ tenantId: 1, userId: 1 }, options),
        c.memberships.createIndex({ userId: 1, status: 1, tenantId: 1 }, { timeoutMS: 5000 }),
        c.entitlements.createIndex({ tenantId: 1 }, options),
        c.storage.createIndex({ tenantId: 1 }, options),
        c.funds.createIndex({ tenantId: 1, groupId: 1 }, options),
      ]).catch((error: unknown) => {
        indexes = undefined
        throw error
      })
      await indexes

      const creationHash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
      const filter = { ownerUserId, creationKey }
      const tenantId = new mongoose.Types.ObjectId()
      const now = new Date()
      const zero = mongoose.mongo.Long.ZERO
      const stamp = { createdAt: now, updatedAt: now, version: 1 }
      const scoped = { tenantId, ...stamp }
      const seededGroups = groups.map((group) => ({
        ...group,
        ...scoped,
        _id: new mongoose.Types.ObjectId(),
        status: 'active',
      }))
      const wedding = {
        ...input,
        ...stamp,
        _id: tenantId,
        ownerUserId,
        creationKey,
        creationHash,
        weddingDate: new Date(input.weddingDate + 'T00:00:00Z'),
        status: 'setup' as const,
        theme: { version: 1 },
        approvalPolicy: {},
        guestCount: 0,
        memberCount: 1,
      }
      const session = await connection.startSession()
      try {
        const result = await session.withTransaction(
          async () => {
            const existing = await c.tenants.findOne(filter, { session })
            if (existing) return { wedding: existing, created: false }
            await c.tenants.insertOne(wedding, { session })
            await c.groups.insertMany(seededGroups, { session })
            const membership = {
              ...scoped,
              userId: ownerUserId,
              status: 'active' as const,
              joinedAt: now,
              groupGrants: seededGroups.map((group) => ({
                groupId: group._id,
                role: 'tenant_owner',
                permissions: [],
              })),
            }
            await c.memberships.insertOne(membership, { session })
            await c.entitlements.insertOne(
              {
                ...scoped,
                planKey: 'free',
                state: 'active',
                memberLimit: 50,
                guestLimit: 2000,
                galleryLimitBytes: mongoose.mongo.Long.fromNumber(5_000_000_000),
                documentLimitBytes: mongoose.mongo.Long.fromNumber(100_000_000),
              },
              { session },
            )
            await c.storage.insertOne(
              {
                ...scoped,
                galleryUsedBytes: zero,
                galleryReservedBytes: zero,
                documentUsedBytes: zero,
                documentReservedBytes: zero,
              },
              { session },
            )
            await c.funds.insertMany(
              seededGroups.map((group) => ({
                ...scoped,
                groupId: group._id,
                name: group.label,
                currency: 'INR',
                balancePaise: zero,
              })),
              { session },
            )
            return { wedding, created: true }
          },
          { timeoutMS: 12000 },
        )
        return { ...result, conflict: result.wedding.creationHash !== creationHash }
      } catch (error) {
        if (!(error instanceof mongoose.mongo.MongoServerError && error.code === 11000)) throw error
        const existing = await c.tenants.findOne(filter, { timeoutMS: 3000 })
        if (!existing) throw error
        return {
          wedding: existing,
          created: false,
          conflict: existing.creationHash !== creationHash,
        }
      } finally {
        await session.endSession()
      }
    },
    list(userId: Types.ObjectId) {
      return accessible(userId)
    },
    async find(userId: Types.ObjectId, id: string) {
      return (await accessible(userId, new mongoose.Types.ObjectId(id)))[0] ?? null
    },
  }
}
