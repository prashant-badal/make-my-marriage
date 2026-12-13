import { redirect } from 'next/navigation'
import { authHref, authLocale, type AuthSearchParams } from '../../../auth/routes'
import { createAuthClient } from '../../../auth/supabase'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const params = await searchParams
  const locale = authLocale(params.lang)
  const supabase = await createAuthClient(false)
  const result = await supabase?.auth.getUser()
  if (!result?.data.user || result.error) redirect(authHref('login', locale))
  return (
    <AuthPreview
      mode="account"
      locale={locale}
      error={params.error === 'signout' ? 'signout' : undefined}
    />
  )
}
