import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createTranslator } from 'next-intl'
import en from '../../../../../messages/en.json'
import hi from '../../../../../messages/hi.json'
import { authHref, authLocale, type AuthSearchParams } from '../../../../auth/routes'
import { createAuthClient } from '../../../../auth/supabase'
import { env } from '../../../../config/env'
import { BrandMark } from '../../../brand-mark'
import { WeddingForm } from './wedding-form'
import styles from './wedding.module.css'
import { weddingFields, weddingTimeZones } from './wedding-draft'

export default async function Page({ searchParams }: { searchParams: AuthSearchParams }) {
  const locale = authLocale((await searchParams).lang)
  const supabase = await createAuthClient(false)
  const result = await supabase?.auth.getUser()
  if (!result?.data.user || result.error) redirect(authHref('login', locale))

  const t = createTranslator({ locale, messages: locale === 'hi' ? hi : en })
  const otherLocale = locale === 'en' ? 'hi' : 'en'
  const accountHref = authHref('account', locale)
  const fields = weddingFields.map((key) => ({
    key,
    label: t(`wedding.fields.${key}.label`),
    error: t(`wedding.fields.${key}.error`),
  }))
  const timezones = weddingTimeZones.map((id) => ({ id, label: t(`wedding.zones.${id}`) }))

  return (
    <div className={styles.page} lang={locale}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href={accountHref} className={styles.brand}>
            <BrandMark />
            <span>{env.name}</span>
          </Link>
          <Link
            className={styles.language}
            href={authHref('createWedding', otherLocale)}
            hrefLang={otherLocale}
            lang={otherLocale}
          >
            {otherLocale === 'hi' ? 'हिन्दी' : 'English'}
          </Link>
        </div>
      </header>
      <main className={styles.main}>
        <WeddingForm
          accountHref={accountHref}
          loginHref={authHref('login', locale)}
          locale={locale}
          fields={fields}
          timezones={timezones}
          copy={{
            title: t('wedding.title'),
            description: t('wedding.description'),
            preview: t('wedding.preview'),
            dateHint: t('wedding.dateHint'),
            submit: t('wedding.submit'),
            pending: t('wedding.pending'),
            back: t('wedding.back'),
            unavailable: t('wedding.unavailable'),
            signedOut: t('wedding.signedOut'),
            login: t('auth.login.link'),
            reviewTitle: t('wedding.reviewTitle'),
            reviewDescription: t('wedding.reviewDescription'),
            couple: t('wedding.couple'),
            when: t('wedding.when'),
            where: t('wedding.where'),
            edit: t('wedding.edit'),
            sample: t('wedding.sample'),
            save: t('wedding.save'),
            saving: t('wedding.saving'),
            saveErrors: {
              signedOut: t('wedding.signedOut'),
              profileRequired: t('wedding.profileRequired'),
              conflict: t('wedding.conflict'),
              invalid: t('wedding.invalid'),
              unavailable: t('wedding.saveUnavailable'),
            },
          }}
        />
      </main>
    </div>
  )
}
