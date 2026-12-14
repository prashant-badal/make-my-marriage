import { authLocale, type AuthSearchParams } from '../../../auth/routes'
import { pendingInvitationEmail } from '../../../auth/pending-invitation'
import { AuthPreview } from '../auth-preview'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  return (
    <AuthPreview
      mode="register"
      locale={authLocale((await searchParams).lang)}
      invitedEmail={await pendingInvitationEmail()}
    />
  )
}
