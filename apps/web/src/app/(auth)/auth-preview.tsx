import Image from 'next/image'
import Link from 'next/link'
import { createTranslator } from 'next-intl'
import en from '../../../messages/en.json'
import hi from '../../../messages/hi.json'
import { authEmailHref } from '../../auth/email-link'
import { authHref, type AuthLocale } from '../../auth/routes'
import { authConfigured } from '../../auth/supabase'
import { workspaceHref, type WeddingWorkspace } from '../../auth/workspaces'
import { env } from '../../config/env'
import { BrandMark } from '../brand-mark'
import { signOut } from './actions'
import styles from './auth.module.css'
import { completeEmailLink } from './email-link-action'
import { LiveAuthForm } from './live-auth-form'
import { RecoveryForm } from './recovery-form'

type Mode = 'login' | 'register' | 'demo' | 'account' | 'forgot' | 'resend' | 'reset' | 'emailLink'

export function AuthPreview({
  mode,
  locale,
  error,
  passwordUpdated,
  emailLink,
  workspaces,
  invitedEmail,
}: {
  mode: Mode
  locale: AuthLocale
  error?: 'confirmation' | 'signout' | 'recovery' | 'emailBrowser'
  passwordUpdated?: boolean
  emailLink?: { type: 'email' | 'signup' | 'recovery'; token: string }
  workspaces?: WeddingWorkspace[] | null
  invitedEmail?: string | undefined
}) {
  const t = createTranslator({ locale, messages: locale === 'hi' ? hi : en })
  const href = (page: Mode) => authHref(page, locale)
  const otherLocale = locale === 'en' ? 'hi' : 'en'
  const register = mode === 'register'

  return (
    <div className={styles.page} lang={locale}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link className={styles.brand} href="/">
            <BrandMark />
            <span>{env.name}</span>
          </Link>
          <Link
            className={styles.language}
            href={
              emailLink
                ? authEmailHref(emailLink.type, emailLink.token, otherLocale)
                : authHref(mode, otherLocale, error)
            }
            prefetch={emailLink ? false : undefined}
            hrefLang={otherLocale}
            lang={otherLocale}
          >
            {otherLocale === 'hi' ? 'हिन्दी' : 'English'}
          </Link>
        </div>
      </header>

      <main className={styles.content}>
        <aside className={styles.editorial} aria-label={t('auth.editorialTitle')}>
          <div className={styles.editorialInner}>
            <div className={styles.portrait}>
              <Image
                src="/auth/couple.webp"
                alt=""
                fill
                loading="eager"
                sizes="(min-width: 1024px) 520px, 100px"
              />
            </div>
            <div className={styles.caption}>
              <p className={styles.tagline}>{t('tagline')}</p>
              <p className={styles.editorialTitle}>{t('auth.editorialTitle')}</p>
              <p className={styles.editorialText}>{t('auth.editorialText')}</p>
            </div>
          </div>
        </aside>

        <section className={styles.panel} aria-labelledby="auth-title">
          <div className={styles.card}>
            <div>
              <h1 id="auth-title">{t(`auth.${mode}.title`)}</h1>
              <p className={styles.description}>{t(`auth.${mode}.description`)}</p>
            </div>

            {error && (
              <p className={styles.notice} role="alert">
                {t(`auth.errors.${error}`)}
              </p>
            )}
            {passwordUpdated && (
              <p className={styles.notice} role="status">
                {t('auth.recovery.updated')}
              </p>
            )}

            {mode === 'emailLink' && emailLink && (
              <form className={styles.fields} action={completeEmailLink.bind(null, locale)}>
                <input type="hidden" name="type" value={emailLink.type} />
                <input type="hidden" name="token_hash" value={emailLink.token} />
                <button type="submit" className={styles.primary}>
                  {t(
                    emailLink.type === 'recovery'
                      ? 'auth.emailLink.reset'
                      : 'auth.emailLink.confirm',
                  )}
                </button>
              </form>
            )}

            {(mode === 'forgot' || mode === 'resend' || mode === 'reset') && (
              <>
                {authConfigured ? (
                  <RecoveryForm
                    mode={mode}
                    locale={locale}
                    copy={{
                      email: t('auth.email'),
                      password: t('auth.recovery.newPassword'),
                      confirmation: t('auth.recovery.confirmPassword'),
                      passwordHint: t('auth.live.passwordHint'),
                      submit: t(`auth.${mode}.submit`),
                      pending: t('auth.live.pending'),
                      messages: {
                        invalid: t('auth.recovery.invalidEmail'),
                        weakPassword: t('auth.recovery.passwordRule'),
                        mismatch: t('auth.recovery.mismatch'),
                        expired: t('auth.errors.recovery'),
                        retry: t('auth.recovery.retry'),
                        sent: t(mode === 'resend' ? 'auth.resend.sent' : 'auth.forgot.sent'),
                      },
                    }}
                  />
                ) : (
                  <p className={styles.notice}>{t('auth.recovery.unavailable')}</p>
                )}
                <div className={styles.recoveryLinks}>
                  {mode === 'reset' && <Link href={href('forgot')}>{t('auth.forgot.link')}</Link>}
                  <Link href={href('login')}>{t('auth.recovery.back')}</Link>
                </div>
              </>
            )}

            {mode === 'account' && (
              <form action={signOut.bind(null, locale)} className={styles.fields}>
                {workspaces === null && <p role="status">{t('wedding.listUnavailable')}</p>}
                {Boolean(workspaces?.length) && (
                  <section aria-labelledby="saved-weddings" className={styles.fields}>
                    <h2 id="saved-weddings">{t('wedding.saved')}</h2>
                    <ul className={styles.fields}>
                      {workspaces?.map((wedding) => (
                        <li key={wedding.id}>
                          <Link
                            href={workspaceHref(wedding.id, locale)}
                            className={styles.secondary}
                          >
                            {t('wedding.workspaceTitle', {
                              bride: wedding.brideName,
                              groom: wedding.groomName,
                            })}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <Link href={authHref('createWedding', locale)} className={styles.primary}>
                  {t('wedding.title')}
                </Link>
                <button type="submit" className={styles.secondary}>
                  {t('auth.account.signOut')}
                </button>
              </form>
            )}
            {mode === 'demo' && (
              <>
                <div className={styles.demoWedding}>
                  <p>{t('auth.demo.sample')}</p>
                  <h2>{t('auth.demo.couple')}</h2>
                  <p>{t('auth.demo.status')}</p>
                </div>
                <Link className={styles.primary} href="/#demo">
                  {t('auth.demo.explore')}
                </Link>
                <Link className={styles.secondary} href={href('login')}>
                  {t('auth.login.link')}
                </Link>
              </>
            )}
            {(mode === 'login' || mode === 'register') && (
              <>
                {!authConfigured && (
                  <p className={styles.notice} id="preview-note">
                    {t('auth.notice')}
                  </p>
                )}
                <button className={styles.secondary} type="button" disabled>
                  {t('auth.google')}
                </button>
                {!register && (
                  <div className={styles.methods} aria-label={t('auth.methods')}>
                    <span>{t('auth.password')}</span>
                    <button type="button" disabled>
                      {t('auth.otp')}
                    </button>
                  </div>
                )}
                {authConfigured ? (
                  <LiveAuthForm
                    invitedEmail={invitedEmail}
                    mode={mode}
                    locale={locale}
                    copy={{
                      name: t('auth.fullName'),
                      email: t('auth.email'),
                      password: t('auth.password'),
                      passwordHint: t('auth.live.passwordHint'),
                      submit: t(register ? 'auth.live.register' : 'auth.live.login'),
                      pending: t('auth.live.pending'),
                      messages: {
                        invalid: t('auth.errors.invalid'),
                        weakPassword: t('auth.errors.weakPassword'),
                        unconfirmed: t('auth.errors.unconfirmed'),
                        denied: t(
                          register ? 'auth.errors.signupDenied' : 'auth.errors.loginDenied',
                        ),
                        retry: t('auth.errors.retry'),
                        checkEmail: t('auth.live.checkEmail'),
                      },
                    }}
                  />
                ) : (
                  <div className={styles.fields} aria-describedby="preview-note">
                    {register && (
                      <label>
                        {t('auth.fullName')}
                        <input
                          type="text"
                          value={t('auth.demo.name')}
                          readOnly
                          autoComplete="off"
                        />
                      </label>
                    )}
                    <label>
                      {t('auth.email')}
                      <input
                        type="email"
                        value="priya@example.com"
                        readOnly
                        autoComplete="off"
                        dir="ltr"
                      />
                    </label>
                    <label>
                      {t('auth.password')}
                      <input type="text" value="••••••••••" readOnly autoComplete="off" />
                    </label>
                  </div>
                )}
                {authConfigured && (
                  <div className={styles.recoveryLinks}>
                    {!register && <Link href={href('forgot')}>{t('auth.forgot.link')}</Link>}
                    <Link href={href('resend')}>{t('auth.resend.link')}</Link>
                  </div>
                )}
                <Link
                  className={authConfigured ? styles.secondary : styles.primary}
                  href={href('demo')}
                >
                  {t('auth.tryDemo')} <span aria-hidden="true">→</span>
                </Link>
                <p className={styles.switch}>
                  {register ? t('auth.register.switch') : t('auth.login.switch')}{' '}
                  <Link href={href(register ? 'login' : 'register')}>
                    {register ? t('auth.login.link') : t('auth.register.link')}
                  </Link>
                </p>
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
