import { createTranslator } from 'next-intl'
import en from '../../../messages/en.json'
import hi from '../../../messages/hi.json'
import { env } from '../../config/env'
const english = createTranslator({ locale: 'en', messages: en })
const hindi = createTranslator({ locale: 'hi', messages: hi })
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 text-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 120 48"
        className="mb-7 w-32 fill-none stroke-accent"
        strokeWidth="1.5"
      >
        <path d="M2 32h31Q60 53 87 32h31M60 39Q34 22 60 3Q86 22 60 39ZM60 39Q30 40 29 14Q54 15 60 39Q66 15 91 14Q90 40 60 39Z" />
      </svg>
      <h1 className="font-display text-5xl font-medium tracking-tight text-primary sm:text-7xl">
        {env.name}
      </h1>
      <p className="mt-6 text-lg">{english('tagline')}</p>
      <p lang="hi" className="mt-2 text-muted-foreground">
        {hindi('tagline')}
      </p>
    </main>
  )
}
