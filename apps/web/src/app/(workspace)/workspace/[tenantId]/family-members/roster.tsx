'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import type en from '../../../../../../messages/en.json'
import { familyGroup, familyRole, type Member, type Pending } from '../../../../../auth/family'
import { manageFamily } from '../../../family-actions'
import inviteStyles from '../../../invite.module.css'
import styles from './family.module.css'

type Labels = typeof en.familyMembers
type Roles = Record<(typeof familyRole.options)[number], string>
type Operation = 'edit' | 'remove' | 'resend' | 'cancel'
type Selection = { operation: Operation; record: Member | Pending }

export function FamilyRoster({
  tenantId,
  locale,
  members,
  invitations,
  labels,
  roles,
}: {
  tenantId: string
  locale: string
  members: Member[]
  invitations: Pending[]
  labels: Labels
  roles: Roles
}) {
  const [pending, setPending] = useState(false)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [selection, select] = useState<Selection | null>(null)
  const records = pending ? invitations : members
  const search = query.trim().toLocaleLowerCase(locale)
  const visible: (Member | Pending)[] = records.filter((record: Member | Pending) => {
    const name = 'name' in record ? record.name : ''
    const matchesSearch = [name, record.email].some((value) =>
      value.toLocaleLowerCase(locale).includes(search),
    )
    return matchesSearch && (!group || record.grants.some((grant) => grant.group === group))
  })
  const date = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  })
  const counters = familyGroup.options.map((key) => ({
    name: labels[key],
    count: members.filter((member) => member.grants.some((grant) => grant.group === key)).length,
  }))

  return (
    <>
      <dl className={styles.stats}>
        {[{ name: labels.total, count: members.length }, ...counters].map(({ name, count }) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{count}</dd>
          </div>
        ))}
      </dl>
      <section className={styles.panel} aria-label={labels.title}>
        <div className={styles.tabs}>
          <button type="button" aria-pressed={!pending} onClick={() => setPending(false)}>
            {labels.all} <span>{members.length}</span>
          </button>
          <button type="button" aria-pressed={pending} onClick={() => setPending(true)}>
            {labels.pending} <span>{invitations.length}</span>
          </button>
        </div>
        <div className={styles.filters}>
          <input
            type="search"
            aria-label={labels.search}
            placeholder={labels.search}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select
            aria-label={labels.group}
            value={group}
            onChange={(event) => setGroup(event.target.value)}
          >
            <option value="">{labels.any}</option>
            {familyGroup.options.map((key) => (
              <option key={key} value={key}>
                {labels[key]}
              </option>
            ))}
          </select>
        </div>
        {visible.length ? (
          <table className={styles.table} aria-label={pending ? labels.pending : labels.all}>
            <thead>
              <tr>
                {[
                  pending ? labels.email : labels.member,
                  labels.group,
                  labels.role,
                  pending ? labels.invited : labels.joined,
                  labels.actions,
                ].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((record) => {
                const member = 'owner' in record ? record : null
                const name = member?.name || record.email || labels.unknown
                const actions: Operation[] = member
                  ? member.owner
                    ? []
                    : ['edit', 'remove']
                  : ['resend', 'cancel']
                return (
                  <tr key={record.id}>
                    <th scope="row" className={styles.person}>
                      <span className={styles.avatar} aria-hidden="true">
                        {name
                          .trim()
                          .split(/[\s@]+/)
                          .slice(0, 2)
                          .map((word) => Array.from(word)[0])
                          .join('')
                          .toLocaleUpperCase(locale)}
                      </span>
                      <span>
                        <strong>{name}</strong>
                        {member?.name && record.email && <small>{record.email}</small>}
                        {!member && <small className={styles.status}>{labels.pendingStatus}</small>}
                      </span>
                    </th>
                    <td>
                      <span className={styles.mobileLabel}>{labels.group}</span>
                      {member?.owner ? (
                        <span className={styles.badge}>{labels.ownerGroup}</span>
                      ) : (
                        record.grants.map(({ group }, index) => (
                          <span key={index} className={styles.badge} data-group={group}>
                            {labels[group]}
                          </span>
                        ))
                      )}
                    </td>
                    <td>
                      <span className={styles.mobileLabel}>{labels.role}</span>
                      {member?.owner
                        ? labels.owner
                        : record.grants.map(({ role }) => roles[role]).join(', ') || labels.unknown}
                    </td>
                    <td>
                      <span className={styles.mobileLabel}>
                        {pending ? labels.invited : labels.joined}
                      </span>
                      {record.date ? (
                        <time dateTime={record.date}>{date.format(new Date(record.date))}</time>
                      ) : (
                        labels.unknown
                      )}
                    </td>
                    <td className={styles.rowActions}>
                      {actions.map((operation) => (
                        <button
                          key={operation}
                          type="button"
                          onClick={() => select({ operation, record })}
                        >
                          {operationLabel(operation, labels)}
                        </button>
                      ))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <div className={styles.empty}>
            <h2>
              {records.length
                ? labels.noMatch
                : pending
                  ? labels.emptyPending
                  : labels.emptyMembers}
            </h2>
            {!records.length && !pending && <p>{labels.emptyHelp}</p>}
            {records.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setGroup('')
                }}
              >
                {labels.clear}
              </button>
            )}
          </div>
        )}
      </section>
      {selection && (
        <RecordDialog
          {...{ selection, tenantId, locale, labels, roles }}
          close={() => select(null)}
        />
      )}
    </>
  )
}

function operationLabel(operation: Operation, labels: Labels) {
  return operation === 'cancel' ? labels.cancelInvite : labels[operation]
}

function RecordDialog({
  selection,
  tenantId,
  locale,
  labels,
  roles,
  close,
}: {
  selection: Selection
  tenantId: string
  locale: string
  labels: Labels
  roles: Roles
  close: () => void
}) {
  const { operation, record } = selection
  const dialog = useRef<HTMLDialogElement>(null)
  const [copyStatus, setCopyStatus] = useState('')
  const [result, formAction, busy] = useActionState(
    (_state: Awaited<ReturnType<typeof manageFamily>> | null, form: FormData) =>
      manageFamily(tenantId, locale, form),
    null,
  )
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const link = result && 'link' in result ? result.link : undefined
  const delivered = result && 'delivery' in result && result.delivery === 'accepted'
  const finished = Boolean(link || (result && 'saved' in result))
  const error = result?.error
  const details = {
    remove: labels.removeInfo,
    cancel: labels.cancelInfo,
    resend: labels.resendInfo,
  }
  return (
    <dialog
      ref={dialog}
      className={`${inviteStyles.dialog} ${styles.dialog}`}
      aria-labelledby="manage-family-heading"
      onClose={close}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
    >
      <h2 id="manage-family-heading">{operationLabel(operation, labels)}</h2>
      <p>{record.email}</p>
      {finished ? (
        <div className={styles.dialogFields}>
          <p role="status">{delivered ? labels.sent : link ? labels.fallback : labels.saved}</p>
          {link && !delivered && (
            <>
              <input
                aria-label={labels.copy}
                readOnly
                value={link}
                onFocus={(event) => event.target.select()}
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link)
                    setCopyStatus(labels.copied)
                  } catch {
                    setCopyStatus(labels.copyFailed)
                  }
                }}
              >
                {labels.copy}
              </button>
              <span role="status">{copyStatus}</span>
            </>
          )}
          <button type="button" onClick={() => dialog.current?.close()}>
            {labels.close}
          </button>
        </div>
      ) : (
        <form action={formAction} aria-busy={busy} className={styles.dialogFields}>
          <input type="hidden" name="operation" value={operation} />
          <input type="hidden" name="record" value={record.id} />
          {operation === 'edit' ? (
            <>
              <label>
                {labels.group}
                <select name="group" defaultValue={record.grants[0]?.group}>
                  {familyGroup.options.map((key) => (
                    <option key={key} value={key}>
                      {labels[key]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {labels.role}
                <select name="role" defaultValue={record.grants[0]?.role}>
                  {familyRole.options.map((key) => (
                    <option key={key} value={key}>
                      {roles[key]}
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <p>{details[operation]}</p>
          )}
          {error && (
            <p role="alert">
              {error === 'unavailable'
                ? labels.missing
                : error === 'signIn'
                  ? labels.signIn
                  : labels.failed}
            </p>
          )}
          <div className={styles.dialogButtons}>
            <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>
              {labels.cancel}
            </button>
            <button type="submit" disabled={busy || error === 'unavailable'}>
              {busy
                ? labels.working
                : operation === 'edit'
                  ? labels.save
                  : operationLabel(operation, labels)}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
