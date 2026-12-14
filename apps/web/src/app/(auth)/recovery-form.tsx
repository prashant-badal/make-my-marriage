'use client'

import { useActionState } from 'react'
import type { AuthLocale, RecoveryMode, RecoveryResult } from '../../auth/routes'
import { recoverAccount } from './recovery-actions'
import styles from './auth.module.css'

type Copy = {
  email: string
  password: string
  confirmation: string
  passwordHint: string
  submit: string
  pending: string
  messages: Record<RecoveryResult, string>
}

export function RecoveryForm({
  mode,
  locale,
  copy,
}: {
  mode: RecoveryMode
  locale: AuthLocale
  copy: Copy
}) {
  const [result, action, pending] = useActionState(recoverAccount.bind(null, mode, locale), null)

  if (result === 'sent')
    return (
      <p className={styles.notice} role="status">
        {copy.messages.sent}
      </p>
    )

  return (
    <form className={styles.fields} action={action}>
      {result && (
        <p className={styles.notice} role="alert">
          {copy.messages[result]}
        </p>
      )}
      {mode === 'reset' ? (
        <>
          <div>
            <label>
              {copy.password}
              <input
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={1024}
                autoComplete="new-password"
                aria-describedby="recovery-password-hint"
              />
            </label>
            <p className={styles.fieldHint} id="recovery-password-hint">
              {copy.passwordHint}
            </p>
          </div>
          <label>
            {copy.confirmation}
            <input
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              maxLength={1024}
              autoComplete="new-password"
            />
          </label>
        </>
      ) : (
        <label>
          {copy.email}
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            dir="ltr"
          />
        </label>
      )}
      <button type="submit" className={styles.primary} disabled={pending}>
        {pending ? copy.pending : copy.submit}
      </button>
    </form>
  )
}
