import Image from 'next/image'
import Link from 'next/link'
import { createTranslator } from 'next-intl'
import en from '../../../messages/en.json'
import hi from '../../../messages/hi.json'
import { authHref, type AuthLocale } from '../../auth/routes'
import { authConfigured } from '../../auth/supabase'
import { env } from '../../config/env'
import { BrandMark } from '../brand-mark'
import { signOut } from './actions'
import styles from './auth.module.css'
import { LiveAuthForm } from './live-auth-form'

type Mode = 'login' | 'register' | 'demo' | 'account'

export function AuthPreview({
  mode,
  locale,
  error,
}: {
  mode: Mode
  locale: AuthLocale
  error?: 'confirmation' | 'signout'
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
            href={authHref(mode, otherLocale, error)}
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

            {mode === 'account' && (
              <form action={signOut.bind(null, locale)} className={styles.fields}>
                <button type="submit" className={styles.primary}>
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
