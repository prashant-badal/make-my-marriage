import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import en from '../../../../../../messages/en.json'
import hi from '../../../../../../messages/hi.json'
import { fetchAccountApi } from '../../../../../auth/api'
import { eventsHref, scheduleSchema } from '../../../../../auth/events'
import { familyHref } from '../../../../../auth/family'
import { authHref, authLocale, type AuthSearchParams } from '../../../../../auth/routes'
import { createAuthClient } from '../../../../../auth/supabase'
import { workspaceHref, workspaceId } from '../../../../../auth/workspaces'
import { Schedule } from './schedule'
import styles from './events.module.css'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tenantId: string }>
  searchParams: AuthSearchParams
}) {
  const id = workspaceId.safeParse((await params).tenantId)
  if (!id.success) notFound()
  const locale = authLocale((await searchParams).lang)
  const other = locale === 'hi' ? 'en' : 'hi'
  const messages = locale === 'hi' ? hi : en
  const labels = messages.events
  const supabase = await createAuthClient(false)
  const session = await supabase?.auth.getSession()
  const token = session?.data.session?.access_token
  if (!token) redirect(authHref('login', locale))
  const response = await fetchAccountApi(`/tenants/${id.data}/events`, token)
  if (response?.status === 401) redirect(authHref('login', locale))
  if (response?.status === 404 || response?.status === 403) notFound()
  const result = scheduleSchema.safeParse(response?.ok && (await response.json().catch(() => null)))

  return (
    <div lang={locale} className={styles.page}>
      <header className={styles.header}>
        <Link href={workspaceHref(id.data, locale)} className={styles.brand}>
          Make My Marriage
        </Link>
        <Link href={eventsHref(id.data, other)} lang={other} hrefLang={other}>
          {other === 'hi' ? 'हिन्दी' : 'English'}
        </Link>
      </header>
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <nav aria-label={labels.workspace}>
            <Link href={workspaceHref(id.data, locale)}>{labels.workspace}</Link>
            <Link href={eventsHref(id.data, locale)} aria-current="page">
              {labels.title}
            </Link>
            {result.success && result.data.data.canManage && (
              <Link href={familyHref(id.data, locale)}>{messages.familyMembers.title}</Link>
            )}
          </nav>
        </aside>
        <main className={styles.main}>
          <nav className={styles.breadcrumb} aria-label={labels.workspace}>
            <Link href={workspaceHref(id.data, locale)}>{labels.workspace}</Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">{labels.title}</span>
          </nav>
          {result.success ? (
            <Schedule
              schedule={result.data.data}
              tenantId={id.data}
              locale={locale}
              labels={labels}
            />
          ) : (
            <>
              <h1>{labels.title}</h1>
              <div className={styles.empty} role="alert">
                <p>{labels.unavailable}</p>
                <Link href={eventsHref(id.data, locale)}>{labels.retry}</Link>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
