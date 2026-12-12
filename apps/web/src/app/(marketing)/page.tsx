import Image from 'next/image'
import { createTranslator } from 'next-intl'
import en from '../../../messages/en.json'
import hi from '../../../messages/hi.json'
import { env } from '../../config/env'
import { MobileNav } from './mobile-nav'
import { sampleStories, sampleWedding } from './sample-wedding'
import styles from './home.module.css'

const t = createTranslator({ locale: 'en', messages: en })
const hindi = createTranslator({ locale: 'hi', messages: hi })
const money = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const tasksPercent = Math.round((sampleWedding.tasksDone / sampleWedding.tasksTotal) * 100)
const budgetPercent = Math.round((sampleWedding.spent / sampleWedding.budget) * 100)
const nav = [
  ['features', 'features'],
  ['how-it-works', 'howItWorks'],
  ['templates', 'templates'],
  ['faq', 'faq'],
] as const
const benefits = ['indian', 'family', 'money', 'anywhere'] as const
const marks = ['✧', '♧', '₹', '▣']
const steps = ['workspace', 'invite', 'celebrate'] as const
const comparisons = ['messages', 'expenses', 'deadlines', 'guests', 'photos'] as const
const templates = ['north-indian', 'south-indian', 'gujarati-marwari'] as const
const gallery = ['haldi', 'mehendi', 'sangeet', 'mandap'] as const

function Brand() {
  return (
    <a className={styles.brand} href="#top">
      <svg width="40" height="27" viewBox="0 0 48 32" fill="none" aria-hidden="true">
        <circle cx="12" cy="8" r="2.4" fill="currentColor" />
        <circle cx="36" cy="8" r="2.4" fill="currentColor" />
        <path
          d="M4 6.5C5.5 11.5 8 14 11 14m-2 13v-9c0-3 1.5-4.5 3.5-4.5s3.5 1.5 5 4l3 7.5M44 6.5C42.5 11.5 40 14 37 14m2 13v-9c0-3-1.5-4.5-3.5-4.5s-3.5 1.5-5 4l-3 7.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="m17.5 17.5 6.5-5.5 6.5 5.5" stroke="var(--color-accent)" strokeWidth="2.2" />
        <circle cx="24" cy="12" r="1.9" fill="var(--color-accent)" />
      </svg>
      <span>{env.name}</span>
    </a>
  )
}

function NavLinks() {
  return nav.map(([anchor, label]) => (
    <a key={anchor} href={`#${anchor}`}>
      {t(`home.nav.${label}`)}
    </a>
  ))
}

export default function Home() {
  return (
    <div className={styles.page} id="top">
      <header className={styles.header}>
        <div className={`${styles.container} ${styles.headerInner}`}>
          <Brand />
          <nav className={styles.desktopNav} aria-label={t('home.navigation')}>
            <NavLinks />
          </nav>
          <div className={styles.headerActions}>
            <a className={styles.previewLink} href="#preview-status">
              {t('home.nav.preview')}
            </a>
            <a className={styles.primary} href="#start">
              {t('home.plan')}
            </a>
            <MobileNav label={t('home.navigation')}>
              <NavLinks />
              <a href="#preview-status">{t('home.nav.preview')}</a>
            </MobileNav>
          </div>
        </div>
      </header>

      <main>
        <section className={`${styles.container} ${styles.hero}`} aria-labelledby="hero-title">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>{t('home.hero.kicker')}</p>
            <h1 id="hero-title">
              {t('home.hero.title')} <em>{t('home.hero.accent')}</em>
            </h1>
            <p className={styles.heroDescription}>{t('home.hero.description')}</p>
            <div className={styles.actions}>
              <a className={styles.primary} href="#start">
                {t('home.plan')} <span aria-hidden="true">→</span>
              </a>
              <a className={styles.secondary} href="#demo">
                {t('home.demo')}
              </a>
            </div>
            <p className={styles.heroFootnote}>{t('home.hero.footnote')}</p>
          </div>
          <div className={styles.heroVisual} id="demo">
            <div className={styles.portrait}>
              <Image
                src="/landing/wedding-portrait.webp"
                alt={t('home.hero.photo')}
                fill
                preload
                sizes="(min-width: 1100px) 460px, (min-width: 650px) 50vw, 85vw"
              />
            </div>
            <dl className={styles.stats} aria-label={t('home.sample.label')}>
              <div className={styles.progressCard}>
                <dt className={styles.eyebrow}>{t('home.sample.label')}</dt>
                <dd>
                  <strong>{t('home.sample.wedding', { couple: sampleWedding.couple })}</strong>
                  <span>
                    {t('home.sample.progress', {
                      days: sampleWedding.daysToGo,
                      done: sampleWedding.tasksDone,
                      total: sampleWedding.tasksTotal,
                      percent: tasksPercent,
                    })}
                  </span>
                  <progress
                    aria-label={t('home.sample.taskProgress')}
                    value={tasksPercent}
                    max={100}
                  />
                </dd>
              </div>
              <div>
                <dt>{t('home.sample.budget')}</dt>
                <dd>
                  <strong>{money.format(sampleWedding.spent)}</strong>{' '}
                  <span>/ {money.format(sampleWedding.budget)}</span>
                </dd>
              </div>
              <div>
                <dt>{t('home.sample.rsvp')}</dt>
                <dd>
                  <strong className={styles.positive}>
                    {t('home.sample.confirmed', { number: sampleWedding.confirmed })}
                  </strong>{' '}
                  <span>/ {t('home.sample.invited', { number: sampleWedding.invited })}</span>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <div className={styles.band}>
          <ul className={`${styles.container} ${styles.benefits}`}>
            {benefits.map((benefit, index) => (
              <li key={benefit}>
                <span aria-hidden="true">{marks[index]}</span>
                {t(`home.benefits.${benefit}`)}
              </li>
            ))}
          </ul>
        </div>

        <section
          className={`${styles.container} ${styles.section}`}
          aria-labelledby="comparison-title"
        >
          <div className={styles.centerHeading}>
            <h2 id="comparison-title">{t('home.comparison.title')}</h2>
            <p>{t('home.comparison.description')}</p>
          </div>
          <div className={styles.comparison}>
            {(['before', 'after'] as const).map((side) => (
              <article key={side} className={side === 'after' ? styles.after : undefined}>
                <h3>{t(`home.comparison.${side}.title`)}</h3>
                <ul>
                  {comparisons.map((item) => (
                    <li key={item}>
                      <span aria-hidden="true">{side === 'before' ? '–' : '✓'}</span>
                      {t(`home.comparison.${side}.${item}`)}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.band} id="features" aria-labelledby="features-title">
          <div className={`${styles.container} ${styles.section}`}>
            <div className={styles.sectionHeading}>
              <h2 id="features-title">{t('home.features.title')}</h2>
              <p>{t('home.features.description')}</p>
            </div>
            <div className={styles.features}>
              <article className={styles.planning}>
                <h3>{t('home.features.planning')}</h3>
                <ul className={styles.taskGrid}>
                  {sampleWedding.tasks.map((task) => (
                    <li key={task.name}>
                      {task.name}
                      <span data-status={task.status}>{t(`home.status.${task.status}`)}</span>
                    </li>
                  ))}
                </ul>
              </article>
              <article className={styles.finance}>
                <h3>{t('home.features.finance')}</h3>
                <div className={styles.inset}>
                  <p>
                    <strong>{money.format(sampleWedding.spent)}</strong>{' '}
                    {t('home.sample.spentOf', { amount: money.format(sampleWedding.budget) })}
                  </p>
                  <p className={styles.positive}>
                    {t('home.sample.remaining', {
                      amount: money.format(sampleWedding.budget - sampleWedding.spent),
                      percent: budgetPercent,
                    })}
                  </p>
                </div>
              </article>
              <article className={styles.guests}>
                <h3>{t('home.features.guests')}</h3>
                <div className={styles.inset}>
                  <p>
                    <strong>
                      {t('home.sample.confirmed', { number: sampleWedding.confirmed })}
                    </strong>{' '}
                    / {t('home.sample.invited', { number: sampleWedding.invited })}
                  </p>
                  <p>{t('home.features.guestDescription')}</p>
                </div>
              </article>
              <article className={styles.invitation}>
                <h3>{t('home.features.invitation')}</h3>
                <div>
                  <strong>
                    {sampleWedding.couple} · {sampleWedding.date}
                  </strong>
                  <p>{t('home.features.invitationDescription')}</p>
                </div>
              </article>
              <article className={styles.vendors}>
                <h3>{t('home.features.vendors')}</h3>
                <p>{t('home.features.vendorDescription')}</p>
              </article>
              <article className={styles.gallery}>
                <h3>{t('home.features.gallery')}</h3>
                <p>{t('home.features.galleryDescription')}</p>
                <div className={styles.galleryGrid}>
                  {gallery.map((photo) => (
                    <Image
                      key={photo}
                      src={`/landing/${photo}.webp`}
                      alt={t(`home.gallery.${photo}`)}
                      width={160}
                      height={110}
                      sizes="(min-width: 1100px) 160px, 25vw"
                    />
                  ))}
                </div>
              </article>
              <article className={styles.offline}>
                <h3>{t('home.features.offline')}</h3>
                <p>{t('home.features.offlineDescription')}</p>
              </article>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className={`${styles.container} ${styles.section}`}
          aria-labelledby="steps-title"
        >
          <div className={styles.centerHeading}>
            <h2 id="steps-title">{t('home.steps.title')}</h2>
          </div>
          <ol className={styles.cards}>
            {steps.map((step, index) => (
              <li key={step}>
                <span className={styles.stepNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{t(`home.steps.${step}.title`)}</h3>
                <p>{t(`home.steps.${step}.description`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="templates" className={styles.band} aria-labelledby="templates-title">
          <div className={`${styles.container} ${styles.section}`}>
            <div className={styles.centerHeading}>
              <h2 id="templates-title">{t('home.templates.title')}</h2>
              <p>{t('home.templates.description')}</p>
            </div>
            <div className={`${styles.cards} ${styles.templateGrid}`}>
              {templates.map((template) => (
                <article key={template}>
                  <Image
                    src={`/landing/${template}.webp`}
                    alt=""
                    width={400}
                    height={176}
                    sizes="(min-width: 768px) 33vw, 90vw"
                  />
                  <div>
                    <h3>{t(`home.templates.${template}.name`)}</h3>
                    <p>{t(`home.templates.${template}.events`)}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.band} aria-labelledby="stories-title">
          <div className={`${styles.container} ${styles.section}`}>
            <div className={styles.centerHeading}>
              <h2 id="stories-title">{t('home.stories.title')}</h2>
              <p>{t('home.stories.disclosure')}</p>
            </div>
            <div className={`${styles.cards} ${styles.stories}`}>
              {sampleStories.map((story) => (
                <figure key={story.name}>
                  <blockquote>“{t(`home.stories.${story.quote}`)}”</blockquote>
                  <figcaption>
                    <strong>{story.name}</strong>
                    <span>{story.location}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section
          id="faq"
          className={`${styles.container} ${styles.section} ${styles.faq}`}
          aria-labelledby="faq-title"
        >
          <div className={styles.centerHeading}>
            <h2 id="faq-title">{t('home.faq.title')}</h2>
          </div>
          {(['preview', 'family', 'languages'] as const).map((key) => (
            <details key={key}>
              <summary>{t(`home.faq.${key}.question`)}</summary>
              <p>{t(`home.faq.${key}.answer`)}</p>
            </details>
          ))}
        </section>

        <section className={styles.finalSection} id="start" aria-labelledby="start-title">
          <div className={styles.container}>
            <h2 id="start-title">{t('home.start')}</h2>
            <p>{t('tagline')}</p>
            <p lang="hi">{hindi('tagline')}</p>
            <p id="preview-status">{t('home.previewNotice')}</p>
            <a className={styles.secondary} href="#demo">
              {t('home.demo')} <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>
      </main>

      <footer className={styles.band}>
        <div className={`${styles.container} ${styles.footer}`}>
          <Brand />
          <p>
            {t('home.footer')} <span lang="hi">हिन्दी</span>
          </p>
        </div>
      </footer>
    </div>
  )
}
