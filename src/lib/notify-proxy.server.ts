// Temporary fallback (2026-12-23): DB triggers now call www.fpistor.com,
// but Vercel's SUPABASE_SERVICE_ROLE_KEY does not match the real service
// role key, so notify auth fails here (401) and no order notifications
// were sent. Until that env var is corrected on Vercel, forward the
// trigger request unchanged to the previous Lovable deployment, which
// has the correct keys. Once auth passes locally this path is unused.
const LEGACY_BASE = 'https://project--fd87e337-5eb6-4095-bf49-0a3f52f40e19.lovable.app'

export async function forwardNotifyToLegacy(
  request: Request,
  path: string,
  reason = 'auth_failed',
): Promise<Response> {
  const body = await request.text()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  const notifyKey = request.headers.get('x-notify-key')
  if (notifyKey) headers['X-Notify-Key'] = notifyKey
  const auth = request.headers.get('authorization')
  if (auth) headers['Authorization'] = auth
  try {
    const res = await fetch(`${LEGACY_BASE}${path}`, { method: 'POST', headers, body })
    const text = await res.text()
    return new Response(text, {
      status: res.status,
      headers: {
        'Content-Type': res.headers.get('content-type') || 'application/json',
        'X-Notify-Forwarded': 'legacy',
        'X-Notify-Auth': reason,
      },
    })
  } catch {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }
}
