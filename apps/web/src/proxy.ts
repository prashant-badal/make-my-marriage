import { type NextRequest, NextResponse } from 'next/server'
import { supabaseWithCookies } from './auth/supabase'

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = supabaseWithCookies({
    getAll: () => request.cookies.getAll(),
    setAll(updates, headers) {
      for (const { name, value } of updates) request.cookies.set(name, value)
      response = NextResponse.next({ request })
      for (const { name, value, options } of updates) response.cookies.set(name, value, options)
      for (const [name, value] of Object.entries(headers)) response.headers.set(name, value)
    },
  })
  await supabase?.auth.getClaims()
  return response
}

export const config = { matcher: ['/account', '/onboarding/create-wedding', '/workspace/:path*'] }
