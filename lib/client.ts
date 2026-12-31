import { labels, provider, type Part, type Feed, type Bundle } from './feeds'
export const feeds = Object.keys(labels) as Feed[]
async function request(m: string, key: Feed, hints?: Promise<Part>): Promise<Part> {
  let res: Part = { error: 'Connection unavailable', at: Date.now() }
  try {
    if (document.documentElement.dataset.portable) throw Error('local')
    const r = await fetch('/api/scan?mint=' + m + '&feed=' + key, {
      signal: AbortSignal.timeout(key === 'rug' ? 13100 : 8900),
      cache: 'no-store',
    })
    if (r.ok) {
      const p = (await r.json()) as Part
      if (p?.at) res = { ...p, via: 'Server' }
    }
  } catch {}
  if (res.v || res.error === 'Not indexed' || res.error === 'No base-token pair') return res
  // Direct calls are useful on networks where the shared server is rate-limited.
  const fallback = await provider(key, m, hints)
  return fallback.v
    ? { ...fallback, via: 'Direct' }
    : {
        ...res,
        error: res.error?.startsWith('HTTP') || res.error === 'Rate limited' ? res.error : fallback.error,
        via: 'Retried',
      }
}
const memory = new Map<string, Part>()
export function keepEvidence(m: string, key: Feed, p: Part): Part {
  if (key !== 'holders' && key !== 'rug') return p
  const sticky = m + '-' + key
  if (p.v) {
    if (memory.size >= 40) memory.delete(memory.keys().next().value!)
    memory.set(sticky, p)
    return p
  }
  const prev = memory.get(sticky)
  return prev?.v && p.at - prev.at >= 0 && p.at - prev.at < 300000
    ? { ...p, v: prev.v, fallbackAt: prev.at }
    : p
}
export async function scan(m: string, step: (x: Bundle) => void) {
  const bundle: Bundle = {}
  // Share the current, uncached report with account discovery without blocking the other feeds.
  const rug = request(m, 'rug').catch((): Part => ({ error: 'Connection failed', at: Date.now() }))
  await Promise.all(
    feeds.map(async (key) => {
      try {
        const part = key === 'rug' ? await rug : await request(m, key, key === 'holders' ? rug : undefined)
        bundle[key] = keepEvidence(m, key, part)
      } catch {
        bundle[key] = { error: 'Connection failed', at: Date.now() }
      }
      step({ ...bundle })
    }),
  )
  return bundle
}
