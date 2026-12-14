'use client'

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { acceptInvitation, makeInvitation, previewInvitation } from './family-actions'
import styles from '../(onboarding)/onboarding/create-wedding/wedding.module.css'
import inviteStyles from './invite.module.css'

type CreateState = Awaited<ReturnType<typeof makeInvitation>> | null
type AcceptState = Awaited<ReturnType<typeof acceptInvitation>> | 'signIn' | null
function subscribeToHash(change: () => void) {
  window.addEventListener('hashchange', change)
  return () => window.removeEventListener('hashchange', change)
}

type OwnerInviteProps = {
  tenantId: string
  locale: string
  trigger?: string
  labels: {
    title: string
    introduction: string
    guidance: string
    email: string
    emailPlaceholder: string
    emailInvalid: string
    role: string
    roleHelp: string
    roles: Record<'family_member' | 'task_manager' | 'admin', { name: string; description: string }>
    group: string
    groupHelp: string
    groups: Record<'bride' | 'groom' | 'common', { name: string; description: string }>
    create: string
    send: string
    resend: string
    pending: string
    share: string
    link: string
    cancel: string
    close: string
    done: string
    another: string
    queuedTitle: string
    queuedFor: string
    delivery: Record<'accepted' | 'unconfirmed' | 'unconfigured', string>
    errors: Record<'invalid' | 'retry' | 'signIn' | 'pending' | 'existing', string>
  }
}

export function OwnerInvite(props: OwnerInviteProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
  }, [open])
  return (
    <>
      <button type="button" className={styles.primary} onClick={() => setOpen(true)}>
        {props.trigger ?? props.labels.title}
      </button>
      <dialog
        ref={dialog}
        className={inviteStyles.dialog}
        aria-labelledby="owner-invite"
        onClose={() => setOpen(false)}
        onCancel={(event) => {
          if (dialog.current?.querySelector('[aria-busy=true]')) event.preventDefault()
        }}
      >
        {open && (
          <InviteContents
            key={attempt}
            {...props}
            close={() => dialog.current?.close()}
            reset={() => setAttempt((current) => current + 1)}
          />
        )}
      </dialog>
    </>
  )
}

function InviteContents({
  tenantId,
  locale,
  labels,
  close,
  reset,
}: OwnerInviteProps & {
  close: () => void
  reset: () => void
}) {
  const [email, setEmail] = useState('')
  const [emailInvalid, setEmailInvalid] = useState(false)
  const [group, setGroup] = useState('')
  const [role, setRole] = useState('family_member')
  const [method, setMethod] = useState<'email' | 'link'>('email')
  const [state, action, pending] = useActionState<CreateState, FormData>((_, form) => {
    setMethod(form.get('delivery') === 'link' ? 'link' : 'email')
    return makeInvitation(tenantId, locale, form)
  }, null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const finished = Boolean(state?.link)
  const queued = state?.delivery === 'accepted'
  const emailMatches = state?.email === email.trim().toLowerCase()
  const existing = state?.error === 'existing' && emailMatches
  const replace = state?.error === 'pending' && emailMatches
  const error =
    state?.error && ((state.error !== 'pending' && state.error !== 'existing') || emailMatches)
      ? state.error
      : null
  const selection = Object.entries(labels.groups).find(([id]) => id === group)?.[1].name
  const roleName = Object.entries(labels.roles).find(([id]) => id === role)?.[1].name
  const [beforeEmail, afterEmail] = labels.queuedFor.split('{email}')
  useEffect(() => {
    if (finished) resultHeading.current?.focus()
  }, [finished])

  return (
    <section className={inviteStyles.content} data-result={queued ? 'queued' : undefined}>
      <header className={inviteStyles.heading}>
        {queued ? (
          <span className={inviteStyles.sentArtwork} aria-hidden="true">
            <span>✉</span>
            <span>✓</span>
          </span>
        ) : (
          <span className={inviteStyles.seal} aria-hidden="true">
            ✉
          </span>
        )}
        <div>
          <h2 id="owner-invite" ref={resultHeading} tabIndex={-1}>
            {queued ? labels.queuedTitle : labels.title}
          </h2>
          {!finished && <p>{labels.introduction}</p>}
        </div>
        <button
          type="button"
          aria-label={labels.close}
          className={inviteStyles.close}
          onClick={close}
          disabled={pending}
        >
          ×
        </button>
      </header>
      {!finished && (
        <form
          action={action}
          aria-busy={pending}
          className={inviteStyles.form}
          onReset={(event) => event.preventDefault()}
        >
          {error && (
            <p role="alert" className={styles.errorBanner}>
              {labels.errors[error]}
            </p>
          )}
          {replace && <input type="hidden" name="replacePending" value="true" />}
          <fieldset className={inviteStyles.form} disabled={pending}>
            <label className={styles.field}>
              {labels.email}
              <input
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                placeholder={labels.emailPlaceholder}
                aria-invalid={existing || emailInvalid || undefined}
                aria-describedby={emailInvalid ? 'owner-invite-email-error' : undefined}
                value={email}
                onInvalid={(event) => {
                  event.preventDefault()
                  setEmailInvalid(true)
                  event.currentTarget.focus()
                }}
                onChange={(event) => {
                  setEmail(event.currentTarget.value)
                  if (emailInvalid) setEmailInvalid(!event.currentTarget.validity.valid)
                }}
              />
              {emailInvalid && (
                <span id="owner-invite-email-error" role="alert" className={styles.fieldError}>
                  {labels.emailInvalid}
                </span>
              )}
            </label>
            <fieldset className={inviteStyles.roles}>
              <legend>{labels.role}</legend>
              <p className={inviteStyles.help}>{labels.roleHelp}</p>
              <div className={inviteStyles.roleOptions}>
                {Object.entries(labels.roles).map(([id, label]) => (
                  <label key={id} className={inviteStyles.role}>
                    <input
                      name="role"
                      type="radio"
                      value={id}
                      required
                      checked={role === id}
                      onChange={() => setRole(id)}
                    />
                    <strong>{label.name}</strong>
                    <span>{label.description}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className={inviteStyles.groups}>
              <legend>{labels.group}</legend>
              <p className={inviteStyles.help}>{labels.groupHelp}</p>
              {Object.entries(labels.groups).map(([id, label]) => (
                <label key={id} className={inviteStyles.group} data-side={id}>
                  <input
                    name="group"
                    type="radio"
                    value={id}
                    required
                    checked={group === id}
                    onChange={() => setGroup(id)}
                  />
                  <span className={inviteStyles.groupMark} aria-hidden="true">
                    {id === 'bride' ? '✿' : id === 'groom' ? '◇' : '∞'}
                  </span>
                  <span>
                    <strong>{label.name}</strong>
                    <span>{label.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </fieldset>
          <p className={inviteStyles.note}>{labels.guidance}</p>
          <div className={inviteStyles.actions}>
            <button type="button" className={styles.secondary} onClick={close} disabled={pending}>
              {labels.cancel}
            </button>
            <button
              type="submit"
              name="delivery"
              value="email"
              className={styles.primary}
              disabled={pending || existing}
            >
              {pending && method === 'email'
                ? labels.pending
                : replace
                  ? labels.resend
                  : labels.send}
            </button>
          </div>
          {!replace && (
            <button
              type="submit"
              name="delivery"
              value="link"
              className={inviteStyles.linkAction}
              disabled={pending || existing}
            >
              {pending && method === 'link' ? labels.pending : labels.create}
            </button>
          )}
        </form>
      )}
      {queued && (
        <p role="status" className={inviteStyles.resultCopy}>
          {beforeEmail}
          <strong>{email.trim()}</strong>
          {afterEmail}
        </p>
      )}
      {queued && selection && roleName && (
        <p className={inviteStyles.badge}>
          {selection} · {roleName}
        </p>
      )}
      {state?.delivery && state.delivery !== 'link' && !queued && (
        <p role="status">{labels.delivery[state.delivery]}</p>
      )}
      {state?.link && (
        <>
          {queued ? (
            <details className={inviteStyles.share}>
              <summary>{labels.link}</summary>
              <label className={styles.field}>
                {labels.share}
                <input
                  aria-label={labels.link}
                  readOnly
                  value={state.link}
                  onFocus={(event) => event.currentTarget.select()}
                />
              </label>
            </details>
          ) : (
            <label className={styles.field}>
              {labels.share}
              <input
                aria-label={labels.link}
                readOnly
                value={state.link}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
          )}
          <div className={inviteStyles.actions}>
            <button className={styles.secondary} type="button" onClick={reset}>
              {labels.another}
            </button>
            <button className={styles.primary} type="button" onClick={close}>
              {labels.done}
            </button>
          </div>
        </>
      )}
    </section>
  )
}

export function AcceptInvite({
  locale,
  canResume,
  initialError,
  account,
  labels,
}: {
  locale: string
  canResume: boolean
  initialError: AcceptState
  account: string
  labels: {
    accept: string
    pending: string
    signIn: string
    account: string
    loading: string
    reload: string
    accepted: string
    expires: string
    groups: Record<'bride' | 'groom' | 'common', string>
    roles: Record<'family_member' | 'task_manager' | 'admin', string>
    errors: Record<NonNullable<AcceptState>, string>
  }
}) {
  const token = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash.slice(1),
    () => null,
  )
  const [state, action, pending] = useActionState<AcceptState, FormData>(
    (_, form) => acceptInvitation(locale, form),
    initialError,
  )
  const valid = token !== null && (token === '' ? canResume : /^[\w-]{43}$/.test(token))
  const [preview, setPreview] = useState<{
    token: string
    attempt: number
    result: Awaited<ReturnType<typeof previewInvitation>>
  }>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!valid || token === null) return
    let current = true
    const form = new FormData()
    form.set('token', token)
    void previewInvitation(form)
      .then((result) => {
        if (current) setPreview({ token, attempt, result })
      })
      .catch(() => {
        if (current) setPreview({ token, attempt, result: { error: 'retry' } })
      })
    return () => {
      current = false
    }
  }, [valid, token, attempt])
  const result =
    preview?.token === token && preview.attempt === attempt ? preview.result : undefined
  const details = valid ? result?.details : undefined
  const error = state ?? (token !== null && !valid ? 'invalid' : result?.error)
  return (
    <form action={action}>
      {(token === null || (valid && !result)) && <p role="status">{labels.loading}</p>}
      {details && (
        <div className={styles.summary}>
          <strong>
            {details.bride} &amp; {details.groom}
          </strong>
          <span>
            {labels.groups[details.group]} · {labels.roles[details.role]}
          </span>
          <span>
            {details.accepted ? (
              labels.accepted
            ) : (
              <>
                {labels.expires}{' '}
                <time dateTime={details.expiresAt}>
                  {new Date(details.expiresAt).toLocaleDateString(
                    locale === 'hi' ? 'hi-IN' : 'en-IN',
                  )}
                </time>
              </>
            )}
          </span>
        </div>
      )}
      {error && (
        <p role="alert" className={styles.errorBanner}>
          {labels.errors[error]}
        </p>
      )}
      <input type="hidden" name="token" value={token ?? ''} />
      <div className={styles.actions}>
        {details && state !== 'existing' && state !== 'expired' && (
          <button className={styles.primary} disabled={pending}>
            {pending ? labels.pending : labels.accept}
          </button>
        )}
        {details && state !== 'existing' && state !== 'expired' && (
          <button
            className={styles.secondary}
            type="submit"
            name="intent"
            value="login"
            disabled={pending}
          >
            {labels.signIn}
          </button>
        )}
        {error === 'retry' && !details && (
          <button
            type="button"
            className={styles.secondary}
            onClick={() => setAttempt(attempt + 1)}
          >
            {labels.reload}
          </button>
        )}
        {state === 'existing' && (
          <a className={styles.secondary} href={account}>
            {labels.account}
          </a>
        )}
      </div>
    </form>
  )
}
