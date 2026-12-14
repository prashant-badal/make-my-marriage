import type { AccountProfile } from '@mmm/contracts'
import type { AccountProfiles } from '@mmm/database'
import { z } from 'zod'
import { AppError } from '../errors/app-error.js'

const emailSchema = z.string().trim().max(254).pipe(z.email())
const nameSchema = z.string().trim().min(1).max(100)

export function profileResponse(
  profile: NonNullable<Awaited<ReturnType<AccountProfiles['find']>>>,
): AccountProfile {
  if (profile.status !== 'active') throw new AppError(403, 'FORBIDDEN', 'Account is disabled')
  return {
    data: {
      id: profile._id.toHexString(),
      email: profile.email,
      displayName: profile.displayName,
      locale: profile.locale,
      version: profile.version,
    },
  }
}

export function initialProfile(user: { email?: unknown; user_metadata?: Record<string, unknown> }) {
  const email = emailSchema.safeParse(user.email)
  if (!email.success) throw new AppError(403, 'FORBIDDEN', 'An account email is required')
  const name = nameSchema.safeParse(user.user_metadata?.display_name)
  return {
    email: email.data,
    displayName: name.success
      ? name.data
      : email.data.slice(0, email.data.indexOf('@')).slice(0, 100),
    locale: user.user_metadata?.locale === 'hi' ? ('hi' as const) : ('en' as const),
  }
}

export async function queryProfile<T>(
  operation: (() => Promise<T>) | undefined,
  unavailable = 'Account profiles unavailable',
) {
  if (operation) {
    try {
      return await operation()
    } catch {
      // Database failures can contain connection details or profile data.
    }
  }
  throw new AppError(503, 'SERVICE_UNAVAILABLE', unavailable)
}
