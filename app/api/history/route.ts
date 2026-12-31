import { candles } from '../../../lib/chart'
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const v = await candles(q.get('mint') || '', q.get('pair') || '', q.get('frame') || '')
  return Response.json(v, { headers: { 'Cache-Control': v.length ? 'private, max-age=30' : 'no-store' } })
}
