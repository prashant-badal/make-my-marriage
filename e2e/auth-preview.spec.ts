import { expect, test } from '@playwright/test'

const expectNavigation = expect.configure({ timeout: 15_000 })
test.describe.configure({ timeout: 60_000 })

for (const width of [390, 768, 1440]) {
  test(`account preview is navigable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const writes: string[] = []
    page.on('request', (request) => {
      if (!['GET', 'HEAD'].includes(request.method())) writes.push(request.method())
    })

    await page.goto('/')
    const header = page.getByRole('banner')
    if (width < 1100) await header.locator('summary').press('Enter')
    await header.getByRole('link', { name: 'Log In' }).press('Enter')
    await expectNavigation(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back.')
    const live = await page.getByRole('button', { name: 'Log In', exact: true }).isVisible()
    const email = page.getByLabel('Email address')
    const password = page.getByLabel('Password', { exact: true })
    await expect(email).toHaveValue(live ? '' : 'priya@example.com')
    if (live) await expect(password).toHaveAttribute('type', 'password')
    else await expect(password).toHaveAttribute('readonly', '')
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Email OTP' })).toBeDisabled()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    await page.getByRole('link', { name: 'Create Account' }).click()
    await expectNavigation(page).toHaveURL(/\/create-account$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your account.')
    await expect(page.getByRole('textbox', { name: 'Full name' })).toHaveValue(
      live ? '' : 'Priya Sharma',
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )

    await page.getByRole('link', { name: 'हिन्दी' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('अपना खाता बनाएँ।')
    await page.getByRole('link', { name: 'डेमो के साथ आगे बढ़ें' }).click()
    await expectNavigation(page).toHaveURL(/\/auth-demo\?lang=hi$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('आप डेमो में हैं।')
    await page.getByRole('link', { name: 'English' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('You’re in the demo.')
    await expect(page.getByText(/No account, session, or wedding was created/)).toBeVisible()

    await page.getByRole('link', { name: 'Explore the sample wedding' }).click()
    await expectNavigation(page).toHaveURL(/\/#demo$/)
    await page.getByRole('main').getByRole('link', { name: 'Plan Your Wedding' }).first().click()
    await expectNavigation(page).toHaveURL(/\/create-account$/)
    expect(writes).toEqual([])
  })
}
