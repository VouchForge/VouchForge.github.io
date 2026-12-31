import { valid } from '../../../lib/feeds'
import { walletEvidence } from '../../../lib/evidence'
const memo = new Map<string, Awaited<ReturnType<typeof walletEvidence>>>()
export async function GET(request: Request) {
  const u = new URL(request.url),
    m = u.searchParams.get('mint'),
    w = u.searchParams.get('owner'),
    brief = u.searchParams.get('brief') === '1'
  if (!valid(w) || !valid(m)) return Response.json({ error: 'Invalid address' }, { status: 400 })
  const key = w + '-' + m + (brief ? '-brief' : '')
  let v = memo.get(key)
  if (!v || Date.now() - v.at > 25000) {
    v = await walletEvidence(w, m, { activity: !brief, history: !brief, timeoutMs: 8500 })
    if (memo.size > 60) memo.delete(memo.keys().next().value!)
    memo.set(key, v)
  }
  return Response.json(v, { headers: { 'Cache-Control': 'no-store' } })
}
