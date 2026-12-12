import type { ErrorCode } from '@mmm/contracts'
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message)
  }
}
export function publicError(error: unknown) {
  if (error instanceof AppError) return error
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') {
    if (error.status === 413) return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Payload too large')
    if (error.status >= 400 && error.status < 500)
      return new AppError(400, 'INVALID_REQUEST', 'Invalid request')
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Internal server error')
}
