import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createTranslator } from 'next-intl'
import { z } from 'zod'
import en from '../../../../../messages/en.json'
import hi from '../../../../../messages/hi.json'
import { fetchAccountApi } from '../../../../auth/api'
import { authHref, authLocale, type AuthSearchParams } from '../../../../auth/routes'
import { createAuthClient } from '../../../../auth/supabase'
import { workspaceHref, workspaceId, workspaceSchema } from '../../../../auth/workspaces'
import styles from '../../../(onboarding)/onboarding/create-wedding/wedding.module.css'
import { WorkspaceInvite } from '../../workspace-invite'
import { familyHref } from '../../../../auth/family'
import { eventsHref } from '../../../../auth/events'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tenantId: string }>
  searchParams: AuthSearchParams
}) {
  const locale = authLocale((await searchParams).lang)
  const id = workspaceId.safeParse((await params).tenantId)
  if (!id.success) notFound()
  const supabase = await createAuthClient(false)
  const session = await supabase?.auth.getSession()
  const token = session?.data.session?.access_token
  if (!token) redirect(authHref('login', locale))

  const response = await fetchAccountApi(`/tenants/${id.data}`, token)
  if (response?.status === 401) redirect(authHref('login', locale))
  if (response?.status === 404 || response?.status === 403) notFound()
  const result = response?.ok
    ? z.object({ data: workspaceSchema }).safeParse(await response.json().catch(() => null))
    : null
  const wedding = result?.success ? result.data.data : null
  const t = createTranslator({ locale, messages: locale === 'hi' ? hi : en })
  const other = locale === 'hi' ? 'en' : 'hi'
  const date =
    wedding &&
    new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(wedding.weddingDate + 'T00:00:00Z'))

  return (
    <div className={styles.page} lang={locale}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href={authHref('account', locale)} className={styles.secondary}>
            {t('wedding.back')}
          </Link>
          <Link
            href={workspaceHref(id.data, other)}
            className={styles.language}
            lang={other}
            hrefLang={other}
          >
            {other === 'hi' ? 'हिन्दी' : 'English'}
          </Link>
        </div>
      </header>
      <main className={styles.main}>
        <section className={styles.card} aria-labelledby="workspace-heading">
          {wedding ? (
            <>
              <h1 id="workspace-heading">
                {t('wedding.workspaceTitle', {
                  bride: wedding.brideName,
                  groom: wedding.groomName,
                })}
              </h1>
              <dl className={styles.summary}>
                <div>
                  <dt>{t('wedding.when')}</dt>
                  <dd>
                    <time dateTime={wedding.weddingDate}>{date}</time> · {wedding.timezone}
                  </dd>
                </div>
                <div>
                  <dt>{t('wedding.where')}</dt>
                  <dd>
                    {[wedding.venue.name, wedding.venue.address, wedding.venue.city]
                      .filter(Boolean)
                      .join(', ')}
                  </dd>
                </div>
              </dl>
              <Link href={eventsHref(wedding.id, locale)} className={styles.secondary}>
                {t('events.title')}
              </Link>
              {wedding.access === 'owner' ? (
                <div className="flex flex-wrap items-center gap-3">
                  <WorkspaceInvite wedding={wedding} locale={locale} />
                  <Link href={familyHref(wedding.id, locale)} className={styles.secondary}>
                    {t('familyMembers.title')}
                  </Link>
                </div>
              ) : (
                <p>
                  {t('family.accessWithRole', {
                    group: t(`family.${wedding.access}`),
                    role: t(`family.${wedding.role ?? 'family_member'}`),
                  })}
                </p>
              )}
            </>
          ) : (
            <h1 id="workspace-heading">{t('wedding.listUnavailable')}</h1>
          )}
        </section>
      </main>
    </div>
  )
}
