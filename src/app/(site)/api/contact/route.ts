/* POST /api/contact — the contact form's back end (ported from the Cloudflare Pages function).
   Validates, screens obvious bots, then sends the message through Resend.
   Env: RESEND_API_KEY (required to send), CONTACT_TO (default hi@boominno.com), CONTACT_FROM. */
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
const looksLikeEmail = (v: string) => /^[^\s@]+@[^\s@.]+\.[^\s@]+$/.test(v)
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

export async function POST(request: Request) {
  let b: Record<string, unknown>
  try { b = await request.json() } catch { return json({ error: 'bad_request' }, 400) }

  const name = clean(b.name, 120)
  const email = clean(b.email, 200)
  const message = clean(b.message, 5000)
  const topic = clean(b.topic, 200)
  const lang = clean(b.lang, 8) || 'en'
  const page = clean(b.page, 200)

  /* silent screens: honeypot + too-fast submit. Both answer 200 so a bot learns nothing. */
  if (clean(b.company, 80)) return json({ ok: true })
  if (typeof b.ms === 'number' && b.ms >= 0 && b.ms < 2500) return json({ ok: true })
  if (!name || !message || !looksLikeEmail(email)) return json({ error: 'invalid' }, 422)

  const key = process.env.RESEND_API_KEY
  if (!key) return json({ error: 'unconfigured' }, 500)

  const to = process.env.CONTACT_TO || 'hi@boominno.com'
  const from = process.env.CONTACT_FROM || 'BOOM website <website@boominno.com>'
  const meta = [`Name:  ${name}`, `Email: ${email}`, topic ? `About: ${topic}` : '', `Lang:  ${lang}`, page ? `Page:  ${page}` : ''].filter(Boolean).join('\n')

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: [email],
      subject: `Website enquiry — ${name}${topic ? ` — ${topic}` : ''}`,
      text: `${message}\n\n—\n${meta}\n`,
      html: `<p style="white-space:pre-wrap;margin:0 0 20px">${esc(message)}</p><hr style="border:0;border-top:1px solid #ddd"><pre style="font:12px/1.6 ui-monospace,monospace;color:#555">${esc(meta)}</pre>`,
    }),
  })
  if (!r.ok) {
    console.error('resend', r.status, await r.text().catch(() => ''))
    return json({ error: 'send_failed' }, 502)
  }
  return json({ ok: true })
}

export function GET() { return json({ error: 'method_not_allowed' }, 405) }
