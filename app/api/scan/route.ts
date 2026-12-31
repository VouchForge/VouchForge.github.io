import { provider, valid, labels, type Feed, type Part } from '../../../lib/feeds'
const recent = new Map<string, Part>()
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams,
    m = q.get('mint') || '',
    key = q.get('feed') as Feed
  if (!valid(m) || !Object.hasOwn(labels, key))
    return Response.json({ error: 'Expected a valid Solana mint and supported source.' }, { status: 400 })
  const id = key + '-' + m,
    hit = recent.get(id)
  if (hit && Date.now() - hit.at < 12000)
    return Response.json(hit, { headers: { 'Cache-Control': 'no-store' } })
  const out = await provider(key, m)
  if (out.v) {
    if (recent.size >= 180) recent.delete(recent.keys().next().value!)
    recent.set(id, out)
  }
  return Response.json(out, {
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
