import '@fontsource-variable/playfair-display/index.css'
import '@fontsource-variable/plus-jakarta-sans/index.css'
import '@fontsource-variable/noto-sans-devanagari/index.css'
import './globals.css'
import { env } from '../config/env'
import { QueryProvider } from '../providers/query'
export const metadata = { title: env.name, metadataBase: new URL(env.app) }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  )
}
