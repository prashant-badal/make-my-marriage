import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import en from '../../../../../../messages/en.json'
import hi from '../../../../../../messages/hi.json'
import { fetchAccountApi } from '../../../../../auth/api'
import { familyHref, pendingSchema, rosterSchema } from '../../../../../auth/family'
import { authHref, authLocale, type AuthSearchParams } from '../../../../../auth/routes'
import { createAuthClient } from '../../../../../auth/supabase'
import { workspaceHref, workspaceId, workspaceSchema } from '../../../../../auth/workspaces'
import { WorkspaceInvite } from '../../../workspace-invite'
import { FamilyRoster } from './roster'
import styles from './family.module.css'

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ tenantId: string }>
  searchParams: AuthSearchParams
}) {
  const locale = authLocale((await searchParams).lang)
  const messages = locale === 'hi' ? hi : en
  const labels = messages.familyMembers
  const other = locale === 'hi' ? 'en' : 'hi'
  const id = workspaceId.safeParse((await params).tenantId)
  if (!id.success) notFound()
  const supabase = await createAuthClient(false)
  const session = await supabase?.auth.getSession()
  const token = session?.data.session?.access_token
  if (!token) redirect(authHref('login', locale))
  const path = `/tenants/${id.data}` as const
  const [workspace, roster, pending] = await Promise.all([
    fetchAccountApi(path, token),
    fetchAccountApi(`${path}/members`, token),
    fetchAccountApi(`${path}/member-invites`, token),
  ])
  const responses = [workspace, roster, pending]
  if (responses.some((response) => response?.status === 401)) redirect(authHref('login', locale))
  if (responses.some((response) => response?.status === 404 || response?.status === 403)) notFound()
  const wedding = workspaceSchema.safeParse((await workspace?.json().catch(() => null))?.data)
  if (wedding.success && wedding.data.access !== 'owner') notFound()
  const members = rosterSchema.safeParse(await roster?.json().catch(() => null))
  const invitations = pendingSchema.safeParse(await pending?.json().catch(() => null))
  const available = wedding.success && members.success && invitations.success
  const invite = wedding.success && (
    <WorkspaceInvite wedding={wedding.data} locale={locale} trigger={labels.invite} />
  )
  return (
    <div className={styles.page} lang={locale}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href={workspaceHref(id.data, locale)} className={styles.brand}>
            Make My Marriage
          </Link>
          <Link href={familyHref(id.data, other)} lang={other} hrefLang={other}>
            {other === 'hi' ? 'हिन्दी' : 'English'}
          </Link>
        </div>
      </header>
      <main className={styles.main}>
        <nav aria-label={labels.workspace} className={styles.breadcrumb}>
          <Link href={workspaceHref(id.data, locale)}>{labels.workspace}</Link>
          <span aria-hidden="true">›</span>
          <span aria-current="page">{labels.title}</span>
        </nav>
        <div className={styles.heading}>
          <div>
            <h1>{labels.title}</h1>
            <p>{labels.intro}</p>
          </div>
          {invite}
        </div>
        {available ? (
          <FamilyRoster
            tenantId={id.data}
            locale={locale}
            members={members.data.data.members}
            invitations={invitations.data.data.invitations}
            labels={labels}
            roles={{
              family_member: messages.family.family_member,
              task_manager: messages.family.task_manager,
              admin: messages.family.admin,
            }}
          />
        ) : (
          <div className={styles.empty} role="alert">
            <p>{labels.unavailable}</p>
            <Link href={familyHref(id.data, locale)}>{labels.retry}</Link>
          </div>
        )}
      </main>
    </div>
  )
}
