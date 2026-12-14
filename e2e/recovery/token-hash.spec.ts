import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:http'
import { createConnection, createServer as createTcpServer, type AddressInfo } from 'node:net'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'

let app: string
const email = 'recovery@example.test'
const oldPassword = 'initial-password'
const newPassword = 'replacement-password'
const tokenHash = 'test_recovery_hash_1234'
const user = { id: 'b026ee42-b5f9-422f-b732-efbe674a80d1', email, aud: 'authenticated' }
let password = oldPassword
let callbackUrl: string | null = null
let verifications = 0
let next: ChildProcess | undefined

function session() {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const expiresAt = Math.floor(Date.now() / 1000) + 3600
  const header = encode({ alg: 'HS256', typ: 'JWT' })
  const claims = encode({ sub: user.id, aud: user.aud, exp: expiresAt })
  return {
    access_token: `${header}.${claims}.dGVzdA`,
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: expiresAt,
    token_type: 'bearer',
    user,
  }
}

const provider = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  let raw = ''
  for await (const chunk of request) raw += chunk
  const body = raw ? JSON.parse(raw) : {}
  function reply(status: number, data: object) {
    response.writeHead(status, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify(data))
  }
  if (url.pathname === '/auth/v1/recover' && body.email === email) {
    callbackUrl = url.searchParams.get('redirect_to')
    return reply(200, {})
  }
  if (url.pathname === '/auth/v1/verify') {
    verifications++
    if (verifications === 1 && body.type === 'recovery' && body.token_hash === tokenHash) {
      return reply(200, session())
    }
    return reply(403, { code: 'otp_expired', msg: 'Expired link' })
  }
  if (url.pathname === '/auth/v1/user' && request.headers.authorization) {
    if (request.method === 'PUT') password = body.password
    return reply(200, user)
  }
  if (url.pathname === '/auth/v1/logout') return reply(200, {})
  if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
    if (body.email === email && body.password === password) return reply(200, session())
    return reply(400, { code: 'invalid_credentials', msg: 'Invalid login credentials' })
  }
  return reply(404, { msg: 'Unexpected mock request' })
})

test.beforeAll(async () => {
  await new Promise<void>((done) => provider.listen(0, '127.0.0.1', done))
  const portProbe = createTcpServer()
  await new Promise<void>((done) => portProbe.listen(0, '127.0.0.1', done))
  const appPort = String((portProbe.address() as AddressInfo).port)
  await new Promise<void>((done) => portProbe.close(() => done()))
  app = `http://127.0.0.1:${appPort}`
  const web = resolve('apps/web')
  const requireWeb = createRequire(resolve(web, 'package.json'))
  const { port } = provider.address() as AddressInfo
  next = spawn(
    process.execPath,
    [requireWeb.resolve('next/dist/bin/next'), 'dev', '-p', appPort, '-H', '127.0.0.1'],
    {
      cwd: web,
      env: {
        ...process.env,
        NEXT_PUBLIC_APP_URL: app,
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${port}`,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local_test',
      },
      stdio: ['ignore', 'inherit', 'inherit'],
    },
  )
  await expect
    .poll(
      async () => {
        if (next?.exitCode != null) throw new Error('Isolated Next.js server exited during startup')
        return new Promise<boolean>((done) => {
          const socket = createConnection(Number(appPort), '127.0.0.1')
          socket.on('connect', () => {
            socket.destroy()
            done(true)
          })
          socket.on('error', () => done(false))
        })
      },
      { timeout: 90_000, intervals: [500, 1000] },
    )
    .toBe(true)
})

test.afterAll(() => {
  if (next?.pid && next.exitCode === null) {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(next.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      next.kill()
    }
  }
  provider.closeAllConnections()
  provider.close()
})

test('a Hindi token-hash email resets the password in a fresh browser context', async ({
  page,
  browser,
}) => {
  await page.goto(`${app}/forgot-password?lang=hi`)
  await page.locator('input[name=email]').fill(email)
  await page.getByRole('button', { name: 'रीसेट लिंक भेजें' }).click()
  await expect.poll(() => callbackUrl).toBe(`${app}/auth/recover?lang=hi`)

  const context = await browser.newContext()
  try {
    const recipient = await context.newPage()
    const link = new URL('/auth/email-link', app)
    link.search = new URLSearchParams({
      type: 'recovery',
      token_hash: tokenHash,
      redirect_to: callbackUrl!,
    }).toString()
    await recipient.goto(link.href)
    await expect(recipient.getByRole('heading', { level: 1 })).toHaveText('ईमेल से आगे बढ़ें')
    await recipient.reload()
    expect(verifications).toBe(0)
    await recipient.getByRole('button', { name: 'पासवर्ड बदलने के लिए आगे बढ़ें' }).click()
    await expect(recipient).toHaveURL(`${app}/reset-password?lang=hi`)
    const account = await context.newPage()
    await account.goto(`${app}/account`)
    await expect(account).toHaveURL(`${app}/login`)
    await account.close()
    await recipient.getByLabel('नया पासवर्ड', { exact: true }).fill(newPassword)
    await recipient.getByLabel('नए पासवर्ड की पुष्टि करें').fill(newPassword)
    await recipient.getByRole('button', { name: 'पासवर्ड बदलें', exact: true }).click()
    await expect(recipient).toHaveURL(`${app}/login?lang=hi&notice=password-updated`)
    expect((await context.cookies()).some(({ name }) => name.startsWith('mmm-recovery'))).toBe(
      false,
    )

    await recipient.goto(`${app}/login`)
    await recipient.locator('input[name=email]').fill(email)
    await recipient.locator('input[name=password]').fill(oldPassword)
    await recipient.getByRole('button', { name: 'Log In', exact: true }).click()
    await expect(recipient.getByRole('main').getByRole('alert')).toContainText(
      'We couldn’t log you in',
    )
    await recipient.locator('input[name=email]').fill(email)
    await recipient.locator('input[name=password]').fill(newPassword)
    await recipient.getByRole('button', { name: 'Log In', exact: true }).click()
    await expect(recipient).toHaveURL(`${app}/account`)
    expect(verifications).toBe(1)
  } finally {
    await context.close()
  }
})
