import { afterEach, expect, it, vi } from 'vitest'
import { makeInviteMailer } from '../src/wedding/invite-email.js'

const settings = {
  apiKey: 're_test_key',
  from: 'invites@example.test',
  appUrl: 'https://weddings.example.test',
}
const token = 't'.repeat(43)
const email = 'relative@example.test'
const mailer = makeInviteMailer(settings)

afterEach(() => vi.unstubAllGlobals())

it('sends a localized link to only the invited recipient and marks provider acceptance', async () => {
  const resend = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ id: 'accepted-fixture' }))
  vi.stubGlobal('fetch', resend)
  const expectedLink = settings.appUrl + '/family-invite?lang=hi#' + token
  await expect(mailer(email, token, 'hi')).resolves.toEqual({
    link: expectedLink,
    delivery: 'accepted',
  })
  const [url, request] = resend.mock.calls[0]!
  expect(url).toBe('https://api.resend.com/emails')
  expect(request).toMatchObject({
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: 'Bearer re_test_key',
      'Idempotency-Key': expect.stringMatching(/^family-invite\//),
    },
  })
  const body = JSON.parse(String(request?.body))
  expect(body).toMatchObject({
    from: settings.from,
    to: [email],
    subject: expect.stringContaining('आमंत्रण'),
    html: expect.stringContaining(expectedLink),
    text: expect.stringContaining(expectedLink),
  })
})

it.each([401, 429, 503])(
  'keeps the invitation link usable when Resend returns %i',
  async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status })))
    await expect(mailer(email, token, 'en')).resolves.toEqual({
      link: settings.appUrl + '/family-invite#' + token,
      delivery: 'unconfirmed',
    })
  },
)

it('reports an unconfirmed send on a network failure', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('timeout')))
  await expect(mailer(email, token, 'en')).resolves.toMatchObject({ delivery: 'unconfirmed' })
})
