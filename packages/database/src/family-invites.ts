import { createHash, randomBytes } from 'node:crypto'
import mongoose, { type Connection, type Types } from 'mongoose'
import {
  isFamilyRole,
  type FamilyGroup,
  type FamilyRole,
  type StoredWedding,
  type WeddingMembership,
} from './wedding-workspaces.js'

interface Invite {
  tenantId: Types.ObjectId
  email: string
  invitedByMemberId: Types.ObjectId
  groupGrants: WeddingMembership['groupGrants']
  tokenHash: string
  state: 'pending' | 'accepted' | 'revoked' | 'expired'
  expiresAt: Date
  purgeAt: Date
  createdAt?: Date
  acceptedByUserId?: Types.ObjectId
}

const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const live = { $in: ['setup', 'active'] as StoredWedding['status'][] }
const limit = { timeoutMS: 3000 }
const day = 86400000

export function createFamilyInvites(connection: Connection) {
  let indexes: Promise<string[]> | undefined
  function collections() {
    if (!connection.db || connection.readyState !== 1)
      throw new Error('Invitation store disconnected')
    const db = connection.db
    return {
      invites: db.collection<Invite>('member_invites'),
      members: db.collection<WeddingMembership & { joinedAt?: Date }>('memberships'),
      weddings: db.collection<StoredWedding & { memberCount: number }>('tenants'),
      groups: db.collection<{ tenantId: Types.ObjectId; key: FamilyGroup; status: string }>(
        'groups',
      ),
      entitlements: db.collection<{
        tenantId: Types.ObjectId
        memberLimit: number
        state: string
        activeUntil?: Date
      }>('entitlements'),
      users: db.collection<{ status: string; email: string; displayName?: string }>('users'),
    }
  }

  async function ownerMembership(
    c: ReturnType<typeof collections>,
    userId: Types.ObjectId,
    tenantId: Types.ObjectId,
  ) {
    const owner = await c.weddings.findOne(
      { _id: tenantId, ownerUserId: userId, status: live },
      limit,
    )
    if (!owner) return null
    return c.members.findOne(
      { tenantId, userId, status: 'active', 'groupGrants.role': 'tenant_owner' },
      limit,
    )
  }

  return {
    async roster(userId: Types.ObjectId, id: string, pending: boolean) {
      const c = collections()
      const tenantId = new mongoose.Types.ObjectId(id)
      const owner = await ownerMembership(c, userId, tenantId)
      if (!owner) return null
      const groups = await c.groups.find({ tenantId, status: 'active' }, limit).toArray()
      const groupKeys = new Map(groups.map(({ _id, key }) => [_id.toHexString(), key]))
      const grants = (record: Pick<WeddingMembership, 'groupGrants'>) =>
        record.groupGrants.flatMap(({ groupId, role }) => {
          const group = groupKeys.get(groupId.toHexString())
          return group && isFamilyRole(role) ? [{ group, role }] : []
        })
      if (pending) {
        const invites = await c.invites
          .find(
            { tenantId, state: 'pending', expiresAt: { $gt: new Date() } },
            {
              ...limit,
              sort: { createdAt: -1, _id: -1 },
              projection: { email: 1, groupGrants: 1, createdAt: 1 },
            },
          )
          .toArray()
        return {
          invitations: invites.map((invite) => ({
            id: invite._id.toHexString(),
            email: invite.email,
            grants: grants(invite),
            date: invite.createdAt?.toISOString() ?? null,
          })),
        }
      }
      const members = await c.members
        .find({ tenantId, status: 'active' }, { ...limit, sort: { joinedAt: 1, _id: 1 } })
        .toArray()
      const users = await c.users
        .find(
          { _id: { $in: members.map((member) => member.userId) } },
          { ...limit, projection: { email: 1, displayName: 1 } },
        )
        .toArray()
      const profiles = new Map(users.map((profile) => [profile._id.toHexString(), profile]))
      return {
        members: members.map((member) => {
          const profile = profiles.get(member.userId.toHexString())
          const isOwner = owner._id.equals(member._id)
          return {
            id: member._id.toHexString(),
            email: profile?.email ?? '',
            name: profile?.displayName ?? '',
            owner: isOwner,
            grants: isOwner ? [] : grants(member),
            date: member.joinedAt?.toISOString() ?? null,
          }
        }),
      }
    },
    async manageInvitation(userId: Types.ObjectId, id: string, inviteId: string, resend: boolean) {
      const c = collections()
      const tenantId = new mongoose.Types.ObjectId(id)
      if (!(await ownerMembership(c, userId, tenantId))) return null
      const now = new Date()
      const match = {
        _id: new mongoose.Types.ObjectId(inviteId),
        tenantId,
        state: 'pending' as const,
        expiresAt: { $gt: now },
      }
      if (!resend) {
        const result = await c.invites.updateOne(
          match,
          { $set: { state: 'revoked', updatedAt: now }, $inc: { version: 1 } },
          limit,
        )
        return result.matchedCount ? { cancelled: true as const } : null
      }
      const token = randomBytes(32).toString('base64url')
      const expiresAt = new Date(now.getTime() + 7 * day)
      const result = await c.invites.findOneAndUpdate(
        match,
        {
          $set: {
            tokenHash: digest(token),
            expiresAt,
            purgeAt: new Date(expiresAt.getTime() + 30 * day),
            updatedAt: now,
          },
          $inc: { version: 1 },
        },
        { ...limit, projection: { email: 1 } },
      )
      return result ? { token, email: result.email, expiresAt: expiresAt.toISOString() } : null
    },
    async manageMember(
      userId: Types.ObjectId,
      id: string,
      memberId: string,
      access?: { group: FamilyGroup; role: FamilyRole },
    ) {
      const c = collections()
      const tenantId = new mongoose.Types.ObjectId(id)
      if (!(await ownerMembership(c, userId, tenantId))) return false
      const member = {
        _id: new mongoose.Types.ObjectId(memberId),
        tenantId,
        userId: { $ne: userId },
        status: 'active' as const,
        'groupGrants.role': { $ne: 'tenant_owner' },
      }
      const now = new Date()
      if (access) {
        const group = await c.groups.findOne(
          { tenantId, key: access.group, status: 'active' },
          limit,
        )
        if (!group) return false
        const updated = await c.members.updateOne(
          member,
          {
            $set: {
              groupGrants: [{ groupId: group._id, role: access.role, permissions: [] }],
              updatedAt: now,
            },
            $inc: { version: 1 },
          },
          limit,
        )
        return updated.matchedCount === 1
      }
      const session = await connection.startSession()
      try {
        return await session.withTransaction(
          async () => {
            const removed = await c.members.updateOne(
              member,
              {
                $set: { status: 'revoked', updatedAt: now },
                $inc: { version: 1 },
              },
              { session },
            )
            if (!removed.matchedCount) return false
            const wedding = await c.weddings.updateOne(
              { _id: tenantId, ownerUserId: userId, status: live, memberCount: { $gt: 1 } },
              { $inc: { memberCount: -1, version: 1 }, $set: { updatedAt: now } },
              { session },
            )
            if (!wedding.matchedCount) throw new Error('Wedding member count could not be updated')
            return true
          },
          { timeoutMS: 12000 },
        )
      } finally {
        await session.endSession()
      }
    },
    async inspect(token: string, forAuth: boolean) {
      const c = collections()
      const invite = await c.invites.findOne({ tokenHash: digest(token) }, limit)
      if (!invite || (invite.state !== 'pending' && invite.state !== 'accepted')) return null
      if (invite.state === 'pending' && invite.expiresAt <= new Date()) return null
      const grant = invite.groupGrants[0]
      if (invite.groupGrants.length !== 1 || !grant || !isFamilyRole(grant.role)) return null
      const [wedding, group] = await Promise.all([
        c.weddings.findOne({ _id: invite.tenantId, status: live }, limit),
        c.groups.findOne(
          { _id: grant.groupId, tenantId: invite.tenantId, status: 'active' },
          limit,
        ),
      ])
      if (!wedding || !group) return null
      if (forAuth) {
        const profile = await c.users.findOne(
          { email: invite.email },
          {
            ...limit,
            collation: { locale: 'en', strength: 2 },
            projection: { _id: 1 },
          },
        )
        return {
          email: invite.email,
          next: invite.state === 'accepted' || profile ? ('login' as const) : ('register' as const),
        }
      }
      return {
        bride: wedding.brideName,
        groom: wedding.groomName,
        group: group.key,
        role: grant.role,
        expiresAt: invite.expiresAt.toISOString(),
        accepted: invite.state === 'accepted',
      }
    },
    async create(
      userId: Types.ObjectId,
      id: string,
      input: {
        email: string
        group: FamilyGroup
        role: FamilyRole
        replacePending: boolean
      },
    ) {
      const c = collections()
      const tenantId = new mongoose.Types.ObjectId(id)
      const member = await ownerMembership(c, userId, tenantId)
      if (!member) return null
      const group = await c.groups.findOne({ tenantId, key: input.group, status: 'active' }, limit)
      if (!group) return null
      const users = await c.users.distinct(
        '_id',
        { email: input.email },
        {
          ...limit,
          collation: { locale: 'en', strength: 2 },
        },
      )
      if (
        users.length &&
        (await c.members.findOne(
          {
            tenantId,
            userId: { $in: users },
            status: 'active',
          },
          limit,
        ))
      )
        return { status: 'existing' as const }

      indexes ??= c.invites
        .createIndexes(
          [
            { key: { tokenHash: 1 }, unique: true },
            {
              key: { tenantId: 1, email: 1, state: 1 },
              unique: true,
              partialFilterExpression: { state: 'pending' },
            },
            { key: { purgeAt: 1 }, expireAfterSeconds: 0 },
          ],
          { timeoutMS: 5000 },
        )
        .catch((error: unknown) => {
          indexes = undefined
          throw error
        })
      await indexes

      const token = randomBytes(32).toString('base64url')
      const now = new Date()
      const expiresAt = new Date(now.getTime() + 7 * day)
      const pending = { tenantId, email: input.email, state: 'pending' as const }
      const match = input.replacePending ? pending : { ...pending, expiresAt: { $lte: now } }
      const invite = {
        invitedByMemberId: member._id,
        groupGrants: [{ groupId: group._id, role: input.role, permissions: [] }],
        tokenHash: digest(token),
        expiresAt,
        purgeAt: new Date(expiresAt.getTime() + 30 * day),
        updatedAt: now,
      }
      try {
        await c.invites.updateOne(
          match,
          {
            $set: invite,
            $setOnInsert: { createdAt: now },
            $inc: { version: 1 },
          },
          { ...limit, upsert: true },
        )
      } catch (error) {
        if (
          !input.replacePending &&
          error instanceof mongoose.mongo.MongoServerError &&
          error.code === 11000 &&
          (await c.invites.findOne(pending, limit))
        )
          return { status: 'pending' as const }
        throw error
      }
      return { status: 'created' as const, token, expiresAt: expiresAt.toISOString() }
    },
    async accept(userId: Types.ObjectId, email: string, token: string) {
      const c = collections()
      const session = await connection.startSession()
      try {
        return await session.withTransaction(
          async () => {
            const options = { session }
            const now = new Date()
            const invite = await c.invites.findOne({ tokenHash: digest(token) }, options)
            if (!invite || !['pending', 'accepted'].includes(invite.state))
              return { status: 'expired' as const }
            if (invite.state === 'pending' && invite.expiresAt <= now)
              return { status: 'expired' as const }
            if (invite.email !== email) return { status: 'forbidden' as const }
            const { tenantId } = invite
            const membership = await c.members.findOne({ tenantId, userId }, options)
            if (invite.state === 'accepted') {
              return invite.acceptedByUserId?.equals(userId) && membership?.status === 'active'
                ? { status: 'accepted' as const, tenantId: tenantId.toHexString() }
                : { status: 'expired' as const }
            }
            if (membership?.status === 'active') return { status: 'existing' as const }
            const inviter = await c.members.findOne(
              {
                tenantId,
                _id: invite.invitedByMemberId,
                status: 'active',
                'groupGrants.role': 'tenant_owner',
              },
              options,
            )
            if (
              !inviter ||
              !(await c.users.findOne({ _id: inviter.userId, status: 'active' }, options))
            )
              return { status: 'expired' as const }
            const grant = invite.groupGrants[0]
            if (
              !grant ||
              invite.groupGrants.length !== 1 ||
              !isFamilyRole(grant.role) ||
              !(await c.groups.findOne({ _id: grant.groupId, tenantId, status: 'active' }, options))
            )
              return { status: 'expired' as const }
            const entitlement = await c.entitlements.findOne(
              {
                tenantId,
                state: { $in: ['trial', 'active'] },
                $or: [{ activeUntil: { $exists: false } }, { activeUntil: { $gt: now } }],
              },
              options,
            )
            if (!entitlement) return { status: 'expired' as const }
            const counted = await c.weddings.updateOne(
              {
                _id: tenantId,
                ownerUserId: inviter.userId,
                status: live,
                memberCount: { $lt: entitlement.memberLimit },
              },
              { $inc: { memberCount: 1, version: 1 }, $set: { updatedAt: now } },
              options,
            )
            if (!counted.matchedCount) return { status: 'quota' as const }
            const newMembership = {
              tenantId,
              userId,
              status: 'active' as const,
              groupGrants: [
                { groupId: grant.groupId, role: grant.role, permissions: grant.permissions },
              ],
              joinedAt: now,
              createdAt: now,
              updatedAt: now,
              version: 1,
            }
            if (membership) {
              await c.members.updateOne(
                { _id: membership._id },
                {
                  $set: {
                    status: newMembership.status,
                    groupGrants: newMembership.groupGrants,
                    joinedAt: now,
                    updatedAt: now,
                  },
                  $inc: { version: 1 },
                },
                options,
              )
            } else {
              await c.members.insertOne(newMembership, options)
            }
            await c.invites.updateOne(
              { _id: invite._id },
              {
                $set: { state: 'accepted', acceptedByUserId: userId, updatedAt: now },
                $inc: { version: 1 },
              },
              options,
            )
            return { status: 'accepted' as const, tenantId: tenantId.toHexString() }
          },
          { timeoutMS: 12000 },
        )
      } finally {
        await session.endSession()
      }
    },
  }
}
