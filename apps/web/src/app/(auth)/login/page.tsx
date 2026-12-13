import { authLocale, type AuthSearchParams } from '../../../auth/routes'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const params = await searchParams
  return (
    <AuthPreview
      mode="login"
      locale={authLocale(params.lang)}
      error={params.error === 'confirmation' ? 'confirmation' : undefined}
    />
  )
}
