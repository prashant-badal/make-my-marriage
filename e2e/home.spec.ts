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
    await expect(heading).toHaveText('Your Dream Wedding. Beautifully Organized.')
    await expect(heading).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(main.getByText('Plan Together. Celebrate Together.')).toBeVisible()
    await expect(main.locator('[lang=hi]')).toContainText('जश्न')
    await expect(main.getByRole('progressbar')).toHaveAttribute('value', '70')
    const portrait = main.getByRole('img', { name: /Indian bride and groom/ })
    await expect(portrait).toBeVisible()
    await expect
      .poll(() => portrait.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
    await expect(page.locator('meta[name=viewport]')).toHaveAttribute(
      'content',
      /width=device-width/,
    )
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(250, 247, 242)')
    await expect(heading.getByText('Beautifully Organized.')).toHaveCSS('color', 'rgb(118, 44, 64)')
    const layout = await page.evaluate(async () => {
      await document.fonts.ready
      return {
        width: document.documentElement.scrollWidth,
        families: [...document.fonts]
          .filter((f) => f.status === 'loaded')
          .map((f) => f.family)
          .join(' '),
      }
    })
    expect(layout.width).toBeLessThanOrEqual(width)
    for (const font of ['Playfair Display', 'Plus Jakarta Sans', 'Noto Sans Devanagari']) {
      expect(layout.families).toContain(font)
    }
    if (width < 1100) {
      const menu = page.locator('header details')
      await menu.locator('summary').press('Enter')
      await expect(menu).toHaveAttribute('open', '')
      await menu.getByRole('link', { name: 'Wedding Templates' }).press('Enter')
      await expect(menu).not.toHaveAttribute('open')
      await expect(page).toHaveURL(/#templates$/)
    }
    await main.getByText('Can I start a wedding plan today?', { exact: true }).click()
    await expect(main.getByText(/This preview uses sample data/)).toBeVisible()
    await page.goto('/')
    await expect(heading).toBeVisible()
    expect(errors).toEqual([])
  })
}
