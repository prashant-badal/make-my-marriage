import { createServerClient, type CookieMethodsServer } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { env } from '../config/env'

const settings = z
  .object({
    url: z.url({ protocol: /^https?$/ }).refine((value) => {
      const url = URL.parse(value)
      return (
        url !== null &&
        url.href === url.origin + '/' &&
        (url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname))
      )
    }),
    key: z.string().regex(/^sb_publishable_[a-zA-Z0-9_-]+$/),
  })
  .safeParse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  })

export const authConfigured = settings.success

export function supabaseWithCookies(cookieMethods: CookieMethodsServer) {
  if (!settings.success) return null
  const app = new URL(env.app)
  return createServerClient(settings.data.url, settings.data.key, {
    cookies: cookieMethods,
    cookieOptions: {
      httpOnly: true,
      sameSite: 'lax',
      secure: app.protocol === 'https:' || !['localhost', '127.0.0.1'].includes(app.hostname),
    },
  })
}

export async function createAuthClient(writable: boolean) {
  const store = await cookies()
  return supabaseWithCookies({
    getAll: () => store.getAll(),
    setAll(updates) {
      if (!writable) return
      for (const { name, value, options } of updates) store.set(name, value, options)
    },
  })
}
