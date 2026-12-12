import { z } from 'zod'
export const runtime = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['silent', 'trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
})
export function readEnv<T>(schema: z.ZodType<T>): T {
  const result = schema.safeParse(process.env)
  if (!result.success)
    throw new Error(
      'Invalid environment settings: ' +
        result.error.issues.map((i) => i.path.join('.')).join(', '),
    )
  return result.data
}
