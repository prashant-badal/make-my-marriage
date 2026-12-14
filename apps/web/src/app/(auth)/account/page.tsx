import { redirect } from 'next/navigation'
import { z } from 'zod'
import { fetchAccountApi } from '../../../auth/api'
import { authHref, authLocale, type AuthSearchParams } from '../../../auth/routes'
import { createAuthClient } from '../../../auth/supabase'
import { workspaceSchema } from '../../../auth/workspaces'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const params = await searchParams
  const locale = authLocale(params.lang)
  const supabase = await createAuthClient(false)
  const result = await supabase?.auth.getUser()
  if (!result?.data.user || result.error) redirect(authHref('login', locale))
  const session = await supabase?.auth.getSession()
  const token = session?.data.session?.access_token
  const response = token ? await fetchAccountApi('/tenants', token) : null
  const workspaces = response?.ok
    ? z
        .object({ data: z.array(workspaceSchema) })
        .safeParse(await response.json().catch(() => null))
    : null
  return (
    <AuthPreview
      mode="account"
      locale={locale}
      error={params.error === 'signout' ? 'signout' : undefined}
      workspaces={workspaces?.success ? workspaces.data.data : null}
    />
  )
}
