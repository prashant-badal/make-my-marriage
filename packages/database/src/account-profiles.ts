import mongoose, { type Connection, type Types } from 'mongoose'

export interface ProfileIdentity {
  issuer: string
  subject: string
}

export interface StoredProfile {
  _id: Types.ObjectId
  authIssuer: string
  authSubject: string
  email: string
  displayName: string
  locale: 'en' | 'hi'
  platformRole: 'user' | 'super_admin'
  status: 'active' | 'disabled'
  createdAt: Date
  updatedAt: Date
  version: number
}

const identityFilter = ({ issuer, subject }: ProfileIdentity) => ({
  authIssuer: issuer,
  authSubject: subject,
})

export function createAccountProfiles(connection: Connection) {
  let indexes: Promise<string[]> | undefined

  async function collection() {
    if (!connection.db || connection.readyState !== 1) throw new Error('Profile store disconnected')
    const users = connection.db.collection<StoredProfile>('users')
    indexes ??= users
      .createIndexes(
        [
          { key: { authIssuer: 1, authSubject: 1 }, unique: true, name: 'auth_identity_unique' },
          {
            key: { platformRole: 1 },
            unique: true,
            partialFilterExpression: { platformRole: 'super_admin' },
            name: 'super_admin_unique',
          },
        ],
        { timeoutMS: 5000 },
      )
      .catch((error: unknown) => {
        indexes = undefined
        throw error
      })
    await indexes
    return users
  }

  return {
    async find(identity: ProfileIdentity) {
      return (await collection()).findOne(identityFilter(identity), { timeoutMS: 3000 })
    },
    async bootstrap(
      identity: ProfileIdentity,
      initial: Pick<StoredProfile, 'email' | 'displayName' | 'locale'>,
    ) {
      const users = await collection()
      const filter = identityFilter(identity)
      const now = new Date()
      try {
        await users.updateOne(
          filter,
          {
            $setOnInsert: {
              ...initial,
              platformRole: 'user',
              status: 'active',
              createdAt: now,
              updatedAt: now,
              version: 1,
            },
          },
          { upsert: true, timeoutMS: 3000 },
        )
      } catch (error) {
        // A simultaneous bootstrap may have inserted the same unique identity first.
        if (!(error instanceof mongoose.mongo.MongoServerError && error.code === 11000)) throw error
      }
      return users.findOneAndUpdate(
        { ...filter, status: 'active' },
        [
          {
            $set: {
              email: { $literal: initial.email },
              updatedAt: {
                $cond: [{ $ne: ['$email', { $literal: initial.email }] }, now, '$updatedAt'],
              },
              version: {
                $cond: [
                  { $ne: ['$email', { $literal: initial.email }] },
                  { $add: ['$version', 1] },
                  '$version',
                ],
              },
            },
          },
        ],
        { returnDocument: 'after', timeoutMS: 3000 },
      )
    },
  }
}
