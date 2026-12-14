import { createTranslator } from 'next-intl'
import en from '../../../../messages/en.json'
import hi from '../../../../messages/hi.json'
import { authHref, authLocale, type AuthSearchParams } from '../../../auth/routes'
import { pendingInvitation } from '../../../auth/pending-invitation'
import styles from '../../(onboarding)/onboarding/create-wedding/wedding.module.css'
import { AcceptInvite } from '../invite-forms'
import inviteStyles from '../invite.module.css'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const params = await searchParams
  const locale = authLocale(params.lang)
  const t = createTranslator({ locale, messages: locale === 'hi' ? hi : en })
  return (
    <main className={styles.page + ' ' + styles.main} lang={locale}>
      <section className={styles.card} aria-labelledby="family-invite-heading">
        <span className={inviteStyles.seal + ' ' + inviteStyles.recipientSeal} aria-hidden="true">
          ✉
        </span>
        <h1 id="family-invite-heading">{t('family.invitation')}</h1>
        <p>{t('family.instructions')}</p>
        <AcceptInvite
          locale={locale}
          canResume={Boolean(await pendingInvitation())}
          initialError={
            params.error === 'wrongEmail' ||
            params.error === 'expired' ||
            params.error === 'existing' ||
            params.error === 'full' ||
            params.error === 'retry' ||
            params.error === 'signIn'
              ? params.error
              : null
          }
          account={authHref('account', locale)}
          labels={{
            accept: t('family.accept'),
            pending: t('family.accepting'),
            signIn: t('family.signIn'),
            account: t('wedding.back'),
            loading: t('family.loadingInvite'),
            reload: t('family.reloadInvite'),
            accepted: t('family.acceptedInvite'),
            expires: t('family.inviteExpires'),
            groups: {
              bride: t('family.brideSide'),
              groom: t('family.groomSide'),
              common: t('family.common'),
            },
            roles: {
              family_member: t('family.family_member'),
              task_manager: t('family.task_manager'),
              admin: t('family.admin'),
            },
            errors: {
              invalid: t('family.missing'),
              retry: t('family.retry'),
              wrongEmail: t('family.wrongEmail'),
              expired: t('family.expired'),
              existing: t('family.existing'),
              full: t('family.full'),
              signIn: t('family.signInNeeded'),
            },
          }}
        />
      </section>
    </main>
  )
}
