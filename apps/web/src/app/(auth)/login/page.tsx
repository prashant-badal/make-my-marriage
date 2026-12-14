import { authLocale, type AuthSearchParams } from '../../../auth/routes'
import { pendingInvitationEmail } from '../../../auth/pending-invitation'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const params = await searchParams
  return (
    <AuthPreview
      mode="login"
      invitedEmail={await pendingInvitationEmail()}
      locale={authLocale(params.lang)}
      error={
        params.error === 'confirmation' || params.error === 'emailBrowser'
          ? params.error
          : undefined
      }
      passwordUpdated={params.notice === 'password-updated'}
    />
  )
}
