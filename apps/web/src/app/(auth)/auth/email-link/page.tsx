import { redirect } from 'next/navigation'
import {
  authEmailLocale,
  authEmailToken,
  authEmailType,
  emailLinkFailure,
} from '../../../../auth/email-link'
import { env } from '../../../../config/env'
import { AuthPreview } from '../../auth-preview'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    lang?: string | string[]
    type?: string | string[]
    token_hash?: string | string[]
    redirect_to?: string | string[]
  }>
}) {
  const params = await searchParams
  const type = authEmailType(params.type)
  const locale = authEmailLocale(params.lang, params.redirect_to, type, env.app)
  const token = params.token_hash
  if (!type || !authEmailToken(token)) redirect(emailLinkFailure(type, locale))
  return <AuthPreview mode="emailLink" locale={locale} emailLink={{ type, token }} />
}
