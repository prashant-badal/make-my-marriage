import { authLocale, type AuthSearchParams } from '../../../auth/routes'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const params = await searchParams
  return (
    <AuthPreview
      mode="forgot"
      locale={authLocale(params.lang)}
      error={
        params.error === 'recovery' || params.error === 'emailBrowser' ? params.error : undefined
      }
    />
  )
}
