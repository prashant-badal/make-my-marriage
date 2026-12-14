import { authLocale, type AuthSearchParams } from '../../../auth/routes'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  return <AuthPreview mode="resend" locale={authLocale((await searchParams).lang)} />
}
