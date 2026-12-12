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
