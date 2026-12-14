import { createTranslator } from 'next-intl'
import en from '../../../messages/en.json'
import hi from '../../../messages/hi.json'
import type { AuthLocale } from '../../auth/routes'
import type { WeddingWorkspace } from '../../auth/workspaces'
import { OwnerInvite } from './invite-forms'

export function WorkspaceInvite({
  wedding,
  locale,
  trigger,
}: {
  wedding: Pick<WeddingWorkspace, 'id' | 'brideName' | 'groomName'>
  locale: AuthLocale
  trigger?: string
}) {
  const t = createTranslator({ locale, messages: locale === 'hi' ? hi : en })
  return (
    <OwnerInvite
      tenantId={wedding.id}
      trigger={trigger}
      locale={locale}
      labels={{
        title: t('family.title'),
        introduction: t('family.introduction', {
          bride: wedding.brideName,
          groom: wedding.groomName,
        }),
        guidance: t('family.guidance'),
        email: t('family.email'),
        emailPlaceholder: t('family.emailPlaceholder'),
        emailInvalid: t('family.emailInvalid'),
        role: t('family.role'),
        roleHelp: t('family.roleHelp'),
        roles: {
          family_member: {
            name: t('family.family_member'),
            description: t('family.memberDescription'),
          },
          task_manager: {
            name: t('family.task_manager'),
            description: t('family.managerDescription'),
          },
          admin: { name: t('family.admin'), description: t('family.adminDescription') },
        },
        group: t('family.group'),
        groupHelp: t('family.groupHelp'),
        groups: {
          bride: {
            name: t('family.brideSide'),
            description: t('family.brideDescription'),
          },
          groom: {
            name: t('family.groomSide'),
            description: t('family.groomDescription'),
          },
          common: {
            name: t('family.common'),
            description: t('family.commonDescription'),
          },
        },
        create: t('family.create'),
        send: t('family.send'),
        resend: t('family.resend'),
        pending: t('family.pending'),
        share: t('family.share'),
        link: t('family.link'),
        cancel: t('family.cancel'),
        close: t('family.close'),
        done: t('family.done'),
        another: t('family.another'),
        queuedTitle: t('family.queuedTitle'),
        queuedFor: t('family.queuedFor', { email: '{email}' }),
        delivery: {
          accepted: t('family.emailAccepted'),
          unconfigured: t('family.emailUnconfigured'),
          unconfirmed: t('family.emailUnconfirmed'),
        },
        errors: {
          invalid: t('family.invalid'),
          retry: t('family.retry'),
          signIn: t('family.signInNeeded'),
          pending: t('family.alreadyPending'),
          existing: t('family.alreadyMember'),
        },
      }}
    />
  )
}
