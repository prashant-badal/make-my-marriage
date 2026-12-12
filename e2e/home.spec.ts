import { test, expect } from '@playwright/test'

for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1280, 800],
  [1440, 900],
] as const) {
  test(`home renders at ${width}px without overflow or hydration errors`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error' || (msg.type() === 'warning' && /hydrat/i.test(msg.text())))
        errors.push(msg.text())
    })
    await page.setViewportSize({ width, height })
    const response = await page.goto('/')
    expect(response?.status()).toBe(200)
    const headers = response?.headers()
    expect(headers).not.toHaveProperty('x-powered-by')
    expect(headers?.['x-content-type-options']).toBe('nosniff')
    expect(headers?.['referrer-policy']).toBe('no-referrer')
    expect(headers?.['x-frame-options']).toBe('SAMEORIGIN')
    expect(headers?.['content-security-policy']).toContain("frame-ancestors 'self'")
    const main = page.getByRole('main')
    const heading = main.getByRole('heading', { level: 1 })
    await expect(heading).toHaveText('Make My Marriage')
    await expect(heading).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(main.getByText('Plan Together. Celebrate Together.')).toBeVisible()
    await expect(main.locator('[lang=hi]')).toContainText('जश्न')
    await expect(main.locator('svg')).toHaveAttribute('aria-hidden', 'true')
    await expect(page.locator('meta[name=viewport]')).toHaveAttribute(
      'content',
      /width=device-width/,
    )
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(250, 247, 242)')
    await expect(heading).toHaveCSS('color', 'rgb(118, 44, 64)')
    await expect(main.locator('svg')).toHaveCSS('stroke', 'rgb(197, 163, 107)')
    await expect(main.locator('p').first()).toHaveCSS('color', 'rgb(48, 37, 36)')
    await expect(main.locator('[lang=hi]')).toHaveCSS('color', 'rgb(104, 90, 86)')
    const layout = await page.evaluate(async () => {
      await document.fonts.ready
      return {
        width: document.documentElement.scrollWidth,
        families: [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family)
          .join(' '),
        contained: [...document.querySelectorAll('main > *')].every((el) => {
          const rect = el.getBoundingClientRect()
          return (
            rect.left >= 0 &&
            rect.right <= innerWidth &&
            rect.top >= 0 &&
            rect.bottom <= innerHeight
          )
        }),
      }
    })
    expect(layout.width).toBeLessThanOrEqual(width)
    expect(layout.contained).toBe(true)
    for (const font of ['Playfair Display', 'Plus Jakarta Sans', 'Noto Sans Devanagari']) {
      expect(layout.families).toContain(font)
    }
    await page.reload()
    await expect(heading).toBeVisible()
    expect(errors).toEqual([])
  })
}
