export type RequestId = string
export type Success<T> = { data: T }
export type Page<T> = Success<T[]> & { meta: { nextCursor: string | null; hasMore: boolean } }
export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VERSION_CONFLICT'
  | 'INVALID_TRANSITION'
  | 'IDEMPOTENCY_CONFLICT'
  | 'QUOTA_EXCEEDED'
  | 'INVITE_EXPIRED'
  | 'INVITE_PENDING'
  | 'ALREADY_MEMBER'
  | 'PAYLOAD_TOO_LARGE'
  | 'VALIDATION_FAILED'
  | 'PRECONDITION_REQUIRED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE'
export interface Failure {
  error: {
    code: ErrorCode
    message: string
    requestId: RequestId
    details?: Record<string, unknown>
  }
}
export type ValidationFailure = Failure & { error: { code: 'VALIDATION_FAILED' } }
export type Probe = Success<{ status: 'ok' | 'ready' }>
export type VerifiedSession = Success<{ issuer: string; subject: string }>
export type AccountProfile = Success<{
  id: string
  email: string
  displayName: string
  locale: 'en' | 'hi'
  version: number
}>
export interface WeddingDetails {
  brideName: string
  groomName: string
  weddingDate: string
  timezone: string
  venue: { name: string; address: string; city: string }
}
export interface WeddingWorkspace extends WeddingDetails {
  id: string
  access: 'owner' | 'bride' | 'groom' | 'common'
  role?: 'family_member' | 'task_manager' | 'admin'
}

export interface WeddingEvent {
  id: string
  name: string
  date: string
  time: string
  startAt: string
  venue: string
  group: Exclude<WeddingWorkspace['access'], 'owner'>
  templateKey?: 'haldi' | 'mehendi' | 'sangeet' | 'ceremony' | 'reception'
  version: number
}

export interface WeddingSchedule {
  canManage: boolean
  timezone: string
  groups: WeddingEvent['group'][]
  events: WeddingEvent[]
}
