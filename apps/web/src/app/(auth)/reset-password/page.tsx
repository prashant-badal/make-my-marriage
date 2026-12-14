import { redirect } from 'next/navigation'
import { authHref, authLocale, type AuthSearchParams } from '../../../auth/routes'
import { createAuthClient } from '../../../auth/supabase'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const locale = authLocale((await searchParams).lang)
  const supabase = await createAuthClient(false, 'recovery')
  const result = await supabase?.auth.getUser()
  if (!result?.data.user || result.error) redirect(authHref('forgot', locale, 'recovery'))
  return <AuthPreview mode="reset" locale={locale} />
}
