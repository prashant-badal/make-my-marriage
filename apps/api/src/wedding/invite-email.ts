import { createHash } from 'node:crypto'
import { z } from 'zod'

export interface InviteEmailSettings {
  apiKey: string
  from: string
  appUrl: string
}

const receipt = z.object({ id: z.string().min(1) })

export function makeInviteMailer(settings: InviteEmailSettings) {
  return async (email: string, token: string, locale: 'en' | 'hi') => {
    const link = new URL('/family-invite', settings.appUrl)
    if (locale === 'hi') link.searchParams.set('lang', 'hi')
    link.hash = token
    const hindi = locale === 'hi'
    const subject = hindi
      ? 'Make My Marriage पर शादी का आमंत्रण'
      : 'Your wedding invitation from Make My Marriage'
    const instructions = hindi
      ? 'आपको शादी की योजना में शामिल होने का आमंत्रण मिला है। इसी ईमेल से खाता बनाएँ या लॉग इन करें और आमंत्रण स्वीकार करें। लिंक सात दिनों तक मान्य है।'
      : 'You’ve been invited to join a wedding planning workspace. Create an account or sign in with this email address, then accept the invitation. This link expires in seven days.'
    const button = hindi ? 'आमंत्रण खोलें' : 'Open your invitation'
    const href = link.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    const html = `<html lang="${locale}"><body style="margin:0;background:#faf6ef;color:#302524">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#faf6ef">
        <tr><td align="center" style="padding:24px 12px">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdf8;border:1px solid #d8bb83;border-radius:14px">
            <tr><td style="padding:28px;font-family:Arial,sans-serif">
              <p style="margin:0 0 12px;color:#762840;font-weight:700">Make My Marriage</p>
              <h1 style="margin:0 0 14px;font:600 28px/1.25 Georgia,serif">${subject}</h1>
              <p style="margin:0 0 24px;line-height:1.6">${instructions}</p>
              <a href="${href}" style="display:inline-block;border-radius:6px;background:#762840;color:#fff;padding:13px 19px;text-decoration:none;font-weight:700">${button}</a>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body></html>`

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(6000),
        headers: {
          Authorization: 'Bearer ' + settings.apiKey,
          'Content-Type': 'application/json',
          'Idempotency-Key': 'family-invite/' + createHash('sha256').update(token).digest('hex'),
        },
        body: JSON.stringify({
          from: settings.from,
          to: [email],
          subject,
          text: instructions + '\n\n' + link.href,
          html,
        }),
      })
      if (!response.ok) {
        void response.body?.cancel().catch(() => {})
        return { link: link.href, delivery: 'unconfirmed' as const }
      }
      const accepted = receipt.safeParse(await response.json())
      return {
        link: link.href,
        delivery: accepted.success ? ('accepted' as const) : ('unconfirmed' as const),
      }
    } catch {
      return { link: link.href, delivery: 'unconfirmed' as const }
    }
  }
}
