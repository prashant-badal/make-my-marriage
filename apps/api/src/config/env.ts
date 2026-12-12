import { runtime } from '@mmm/config'
import { z } from 'zod'

export const apiEnv = runtime
  .extend({
    PORT: z
      .string()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().min(1).max(65535))
      .default(5000),
    CORS_ORIGIN: z
      .url({ protocol: /^https?$/ })
      .refine((v) => URL.canParse(v) && new URL(v).origin === v)
      .default('http://localhost:3000'),
    // Check scheme and authority here. The driver validates replica sets and options.
    MONGODB_URI: z
      .string()
      .trim()
      .refine(
        (uri) => !uri || /^mongodb(?:\+srv)?:\/\/(?:[^@/?#\s]+@)?[^@/?#:\s][^\s@]*$/.test(uri),
      )
      .default(''),
  })
  .refine((env) => env.NODE_ENV !== 'production' || Boolean(env.MONGODB_URI), {
    path: ['MONGODB_URI'],
  })
