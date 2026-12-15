import mongoose from 'mongoose'
import { createAccountProfiles } from './account-profiles.js'
import { createWeddingWorkspaces } from './wedding-workspaces.js'
import { createFamilyInvites } from './family-invites.js'
import { createWeddingEvents } from './wedding-events.js'
export type AccountProfiles = ReturnType<typeof createAccountProfiles>
export type WeddingWorkspaces = ReturnType<typeof createWeddingWorkspaces>
export type FamilyInvites = ReturnType<typeof createFamilyInvites>
export type WeddingEvents = ReturnType<typeof createWeddingEvents>
export type { WeddingAccess } from './wedding-workspaces.js'
export type { FamilyRole } from './wedding-workspaces.js'
export { familyRoles } from './wedding-workspaces.js'
export type { StoredWedding } from './wedding-workspaces.js'
export function createDatabase(uri: string, onError: () => void) {
  const connection = mongoose.createConnection()
  let opened = false
  let pending: Promise<void> | undefined
  // Initial failures both reject openUri and emit an error. Report them once,
  // without passing the driver error (which may contain credentials) to callers.
  connection.on('error', () => {
    if (opened) onError()
  })
  const workspaces = createWeddingWorkspaces(connection)
  return {
    profiles: createAccountProfiles(connection),
    workspaces,
    events: createWeddingEvents(connection, workspaces),
    familyInvites: createFamilyInvites(connection),
    async connect() {
      if (!uri || opened) return
      pending ??= connection
        .openUri(uri, {
          autoIndex: false,
          autoCreate: false,
          serverSelectionTimeoutMS: 3000,
          maxPoolSize: 5,
        })
        .then(() => {
          opened = true
        })
        .catch(() => onError())
        .finally(() => {
          pending = undefined
        })
      await pending
    },
    async ready() {
      if (!connection.db || connection.readyState !== 1) return false
      try {
        await connection.db.command({ ping: 1 }, { timeoutMS: 2000 })
        return true
      } catch {
        return false
      }
    },
    async close() {
      await pending
      await connection.close()
      opened = false
    },
  }
}
