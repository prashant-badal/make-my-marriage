import { runtime } from '@mmm/config'
import { z } from 'zod'

const optionalAppOrigin = z
  .string()
  .trim()
  .refine((value) => {
    if (!value) return true
    const url = URL.parse(value)
    return (
      url !== null &&
      url.href === url.origin + '/' &&
      (url.protocol === 'https:' ||
        (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
    )
  })
  .default('')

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
    SUPABASE_URL: z
      .string()
      .trim()
      .refine((value) => {
        if (!value) return true
        const url = URL.parse(value)
        return (
          url !== null &&
          url.href === url.origin + '/' &&
          (url.protocol === 'https:' ||
            (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
        )
      })
      .default(''),
    SUPABASE_PUBLISHABLE_KEY: z
      .string()
      .trim()
      .regex(/^(?:sb_publishable_[\w-]+)?$/)
      .default(''),
    RESEND_API_KEY: z
      .string()
      .trim()
      .regex(/^(?:re_[\w-]+)?$/)
      .default(''),
    INVITE_FROM_EMAIL: z.union([z.literal(''), z.email()]).default(''),
    INVITE_APP_URL: optionalAppOrigin,
    INVITE_WEB_SECRET: z
      .string()
      .trim()
      .refine((value) => !value || value.length >= 32)
      .default(''),
    // Check scheme and authority here. The driver validates replica sets and options.
    MONGODB_URI: z
      .string()
      .trim()
      .refine(
        (uri) => !uri || /^mongodb(?:\+srv)?:\/\/(?:[^@/?#\s]+@)?[^@/?#:\s][^\s@]*$/.test(uri),
      )
      .default(''),
  })
  .refine((env) => Boolean(env.SUPABASE_URL) === Boolean(env.SUPABASE_PUBLISHABLE_KEY), {
    path: ['SUPABASE_PUBLISHABLE_KEY'],
  })
  .refine(
    (env) => {
      const fields = [env.RESEND_API_KEY, env.INVITE_FROM_EMAIL, env.INVITE_APP_URL]
      return fields.every(Boolean) || fields.every((value) => !value)
    },
    { path: ['INVITE_APP_URL'], message: 'Invite email settings must be configured together' },
  )
  .refine((env) => env.NODE_ENV !== 'production' || Boolean(env.MONGODB_URI), {
    path: ['MONGODB_URI'],
  })
