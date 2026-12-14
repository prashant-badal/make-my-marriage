'use client'

import { useActionState } from 'react'
import type { AuthLocale, AuthMode, AuthResult } from '../../auth/routes'
import { authenticate } from './actions'
import styles from './auth.module.css'

type Copy = {
  name: string
  email: string
  password: string
  passwordHint: string
  submit: string
  pending: string
  messages: Record<AuthResult, string>
}

export function LiveAuthForm({
  mode,
  locale,
  copy,
  invitedEmail,
}: {
  mode: AuthMode
  locale: AuthLocale
  copy: Copy
  invitedEmail?: string | undefined
}) {
  const [result, action, pending] = useActionState(authenticate.bind(null, mode, locale), null)
  const register = mode === 'register'

  if (result === 'checkEmail') {
    return (
      <p className={styles.notice} role="status">
        {copy.messages.checkEmail}
      </p>
    )
  }

  return (
    <form action={action} className={styles.fields}>
      {result && (
        <p className={styles.notice} role="alert">
          {copy.messages[result]}
        </p>
      )}
      {register && (
        <label>
          {copy.name}
          <input name="name" type="text" required maxLength={100} autoComplete="name" />
        </label>
      )}
      <label>
        {copy.email}
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
          dir="ltr"
          defaultValue={invitedEmail}
        />
      </label>
      <div>
        <label>
          {copy.password}
          <input
            name="password"
            type="password"
            required
            minLength={register ? 8 : undefined}
            maxLength={1024}
            autoComplete={register ? 'new-password' : 'current-password'}
            aria-describedby={register ? 'password-hint' : undefined}
          />
        </label>
        {register && (
          <span className={styles.fieldHint} id="password-hint">
            {copy.passwordHint}
          </span>
        )}
      </div>
      <button className={styles.primary} type="submit" disabled={pending}>
        {pending ? copy.pending : copy.submit}
      </button>
    </form>
  )
}
