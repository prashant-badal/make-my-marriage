'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef, useState } from 'react'
import type { AuthLocale } from '../../../../auth/routes'
import { previewWedding, saveWedding } from './actions'
import type { WeddingDraft, WeddingField, WeddingPreview, WeddingValues } from './wedding-draft'
import styles from './wedding.module.css'

const initialValues: WeddingValues = {
  brideName: '',
  groomName: '',
  weddingDate: '',
  timezone: 'Asia/Kolkata',
  venueName: '',
  venueAddress: '',
  city: '',
}

const sampleValues: WeddingValues = {
  brideName: 'Priya',
  groomName: 'Rahul',
  weddingDate: '2027-01-25',
  timezone: 'Asia/Kolkata',
  venueName: 'Rambagh Palace',
  venueAddress: 'Bhawani Singh Road',
  city: 'Jaipur',
}

type Props = {
  accountHref: string
  loginHref: string
  locale: AuthLocale
  fields: { key: WeddingField; label: string; error: string }[]
  timezones: { id: string; label: string }[]
  copy: {
    title: string
    description: string
    preview: string
    dateHint: string
    submit: string
    pending: string
    back: string
    unavailable: string
    signedOut: string
    login: string
    reviewTitle: string
    reviewDescription: string
    couple: string
    when: string
    where: string
    edit: string
    sample: string
    save: string
    saving: string
    saveErrors: Record<Awaited<ReturnType<typeof saveWedding>>, string>
  }
}

function SaveWedding({
  wedding,
  keyForDraft,
  accountHref,
  loginHref,
  locale,
  copy,
  edit,
}: Pick<Props, 'accountHref' | 'loginHref' | 'locale' | 'copy'> & {
  wedding: WeddingDraft
  keyForDraft: (draft: WeddingDraft) => string
  edit: () => void
}) {
  const [error, save, pending] = useActionState(async () => {
    const form = new FormData()
    for (const [key, value] of Object.entries(wedding)) form.set(key, value)
    return saveWedding(form, keyForDraft(wedding), locale)
  }, null)

  return (
    <form action={save} aria-busy={pending}>
      {error && (
        <p className={styles.errorBanner} role="alert">
          {copy.saveErrors[error]}{' '}
          {(error === 'signedOut' || error === 'profileRequired') && (
            <Link href={loginHref}>{copy.login}</Link>
          )}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={pending}>
          {pending ? copy.saving : copy.save}
        </button>
        <button type="button" className={styles.secondary} onClick={edit} disabled={pending}>
          {copy.edit}
        </button>
        <Link className={styles.secondary} href={accountHref}>
          {copy.back}
        </Link>
      </div>
    </form>
  )
}

export function WeddingForm({ accountHref, loginHref, locale, fields, timezones, copy }: Props) {
  const [values, setValues] = useState(initialValues)
  const [result, action, pending] = useActionState<WeddingPreview, FormData>(
    (_previous, formData) => previewWedding(formData),
    { status: 'idle' },
  )
  const [checkedValues, setCheckedValues] = useState<WeddingValues | null>(null)
  const [editedResult, setEditedResult] = useState<WeddingPreview | null>(null)
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const saveKeys = useRef(new Map<string, string>())
  const wedding = result.status === 'ready' && result !== editedResult ? result.wedding : null

  useEffect(() => {
    if (result.status === 'invalid')
      form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
    if (result.status === 'ready') heading.current?.focus()
  }, [result, editedResult])

  if (wedding) {
    const date = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(wedding.weddingDate + 'T00:00:00Z'))
    return (
      <section className={styles.card} aria-labelledby="wedding-heading">
        <div>
          <h1 id="wedding-heading" ref={heading} tabIndex={-1}>
            {copy.reviewTitle}
          </h1>
          <p className={styles.description}>{copy.reviewDescription}</p>
        </div>
        <dl className={styles.summary}>
          <div>
            <dt>{copy.couple}</dt>
            <dd>
              {wedding.brideName} &amp; {wedding.groomName}
            </dd>
          </div>
          <div>
            <dt>{copy.when}</dt>
            <dd>
              <time dateTime={wedding.weddingDate}>{date}</time> ·{' '}
              {timezones.find((zone) => zone.id === wedding.timezone)?.label}
            </dd>
          </div>
          <div>
            <dt>{copy.where}</dt>
            <dd>
              {wedding.venueName}, {wedding.venueAddress}, {wedding.city}
            </dd>
          </div>
        </dl>
        <SaveWedding
          key={JSON.stringify(wedding)}
          wedding={wedding}
          keyForDraft={(draft) => {
            const details = JSON.stringify(draft)
            const key = saveKeys.current.get(details) ?? crypto.randomUUID()
            saveKeys.current.set(details, key)
            return key
          }}
          accountHref={accountHref}
          loginHref={loginHref}
          locale={locale}
          copy={copy}
          edit={() => setEditedResult(result)}
        />
      </section>
    )
  }

  return (
    <section className={styles.card} aria-labelledby="wedding-heading">
      <div>
        <h1 id="wedding-heading" ref={heading} tabIndex={-1}>
          {copy.title}
        </h1>
        <p className={styles.description}>{copy.description}</p>
      </div>
      <div className={styles.preview}>
        <p>{copy.preview}</p>
        <button type="button" onClick={() => setValues(sampleValues)} disabled={pending}>
          {copy.sample}
        </button>
      </div>
      {result.status === 'unavailable' && (
        <p className={styles.errorBanner} role="alert">
          {copy.unavailable}
        </p>
      )}
      {result.status === 'signedOut' && (
        <p className={styles.errorBanner} role="alert">
          {copy.signedOut} <Link href={loginHref}>{copy.login}</Link>
        </p>
      )}
      <form
        action={action}
        onSubmit={() => setCheckedValues(values)}
        ref={form}
        noValidate
        aria-busy={pending}
      >
        <fieldset className={styles.grid} disabled={pending}>
          {fields.map(({ key, label, error }) => {
            const invalid =
              result.status === 'invalid' &&
              result.fields[key] &&
              checkedValues?.[key] === values[key]
            const date = key === 'weddingDate'
            const id = 'wedding-' + key
            const hints = [date ? id + '-hint' : '', invalid ? id + '-error' : '']
              .filter(Boolean)
              .join(' ')
            const attributes = {
              id,
              name: key,
              required: true,
              value: values[key],
              'aria-invalid': invalid || undefined,
              'aria-describedby': hints || undefined,
              onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                const value = event.currentTarget.value
                setValues((previous) => ({ ...previous, [key]: value }))
              },
            }
            return (
              <div className={styles.field} key={key}>
                <label htmlFor={id}>{label}</label>
                {key === 'timezone' ? (
                  <select {...attributes}>
                    {timezones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    {...attributes}
                    type={date ? 'date' : 'text'}
                    maxLength={date ? undefined : 160}
                  />
                )}
                {date && (
                  <p className={styles.dateHint} id={id + '-hint'}>
                    {copy.dateHint}
                  </p>
                )}
                {invalid && (
                  <p className={styles.fieldError} id={id + '-error'}>
                    {error}
                  </p>
                )}
              </div>
            )
          })}
        </fieldset>
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={pending}>
            {pending ? copy.pending : copy.submit}
          </button>
          <Link className={styles.secondary} href={accountHref}>
            {copy.back}
          </Link>
        </div>
      </form>
    </section>
  )
}
