import { valid } from './feeds'
export type Point = { x: number; y: number; vol: number }
export const frames = ['1H', '6H', '1D', '7D'] as const
export async function candles(mint: string, pair: string, frame: string): Promise<Point[]> {
  const index = frames.findIndex((x) => x === frame)
  if (!valid(mint) || !valid(pair) || index < 0) return []
  const interval = ['minute', 'minute', 'minute', 'hour'][index],
    agg = [1, 5, 15, 1][index],
    len = [60, 72, 96, 168][index]
  const url =
    'https://api.geckoterminal.com/api/v2/networks/solana/pools/' +
    pair +
    '/ohlcv/' +
    interval +
    '?aggregate=' +
    agg +
    '&limit=' +
    len +
    '&currency=usd&token=' +
    mint
  try {
    const r = await fetch(url, {
      signal: AbortSignal.timeout(5800),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
    if (!r.ok) return []
    const a = ((await r.json()) as any)?.data?.attributes?.ohlcv_list
    const now = Date.now(),
      period = agg * (index === 3 ? 3600000 : 60000)
    return (Array.isArray(a) ? a : [])
      .map(([x, , , , y, vol]) => ({ x: Number(x) * 1000, y: Number(y), vol: Number(vol) }))
      .filter(
        (p) =>
          p.x <= now &&
          p.x >= now - len * period &&
          p.y > 0 &&
          Number.isFinite(p.y) &&
          Number.isFinite(p.vol),
      )
      .sort((a, b) => a.x - b.x)
  } catch {
    return []
  }
}
