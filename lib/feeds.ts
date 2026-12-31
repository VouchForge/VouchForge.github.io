import { launchesFromReport } from './evidence'
// Adapter contracts are shared with the limited browser fallback. No wallet or keys are used.
export const PACT = 'C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump'
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
export const program = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'
export const newer = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const pumpId = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'
export const labels = {
  chain: 'Solana RPC',
  holders: 'Solana accounts',
  jup: 'Jupiter',
  dex: 'DEX Screener',
  rug: 'RugCheck',
  gecko: 'GeckoTerminal',
}
export type Feed = keyof typeof labels
export type Data = Record<string, any>
export type Part = { v?: Data; error?: string; at: number; via?: string; fallbackAt?: number }
export type Bundle = Partial<Record<Feed, Part>>
export function valid(s: unknown): s is string {
  if (typeof s !== 'string' || !s.match(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)) return false
  let n = BigInt(0)
  for (const ch of s)
    n = n * BigInt(58) + BigInt('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(ch))
  return (
    (s.match(/^1*/)?.[0].length || 0) + (n === BigInt(0) ? 0 : Math.ceil(n.toString(2).length / 8)) === 32
  )
}
export const num = (v: any): number | null =>
  (typeof v === 'number' || (typeof v === 'string' && v.trim())) && Number.isFinite(Number(v))
    ? Number(v)
    : null
const str = (s: any, n = 90) =>
  typeof s === 'string'
    ? s
        .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
        .trim()
        .slice(0, n)
    : ''
const list = (a: any): any[] => (Array.isArray(a) ? a : [])
const pk = (s: any) => (valid(s) ? s : undefined)
const yes = (x: any) => (typeof x === 'boolean' ? x : null)
const authority = (a: any) => (a === null ? true : pk(a) ? false : null)
const rpc1 = 'https://api.mainnet.solana.com',
  rpc2 = 'https://solana.api.onfinality.io/public'
export const urls = (m: string) => ({
  chain: 'https://solscan.io/token/' + m,
  holders: 'https://solscan.io/token/' + m + '#holders',
  jup: 'https://api.jup.ag/tokens/v2/search?query=' + m,
  dex: 'https://api.dexscreener.com/token-pairs/v1/solana/' + m,
  rug: 'https://api.rugcheck.xyz/v1/tokens/' + m + '/report',
  gecko: 'https://api.geckoterminal.com/api/v2/networks/solana/tokens/' + m + '?include=top_pools',
})
async function json(url: string, timeout: number, body?: any) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), timeout)
  try {
    const r = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: body ? { 'Content-Type': 'application/json' } : { Accept: 'application/json' },
      ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
    })
    if (!r.ok) {
      r.body?.cancel().catch(() => {})
      throw Error(r.status === 429 ? 'Rate limited' : r.status === 404 ? 'Not indexed' : 'HTTP ' + r.status)
    }
    const text = await r.text()
    if (text.length > 3500000) throw Error('Response too large')
    return JSON.parse(text)
  } catch (e: any) {
    throw Error(
      e?.name === 'AbortError'
        ? 'Timed out'
        : e?.name === 'SyntaxError'
          ? 'Unexpected response'
          : e?.message?.slice(0, 55) || 'No response',
    )
  } finally {
    clearTimeout(timer)
  }
}
async function rpc(host: string, method: string, params: any[], ms = 2850) {
  const j = await json(host, ms, { jsonrpc: '2.0', id: 1, method, params })
  if (!j?.result || j.error) throw Error(j?.error?.code === 429 ? 'Rate limited' : 'RPC unavailable')
  return j.result
}
const params = { encoding: 'jsonParsed', commitment: 'finalized' }
export function parseMint(r: any) {
  const a = r?.value
  if (a === null) return { invalid: 'No account exists for this address on Solana mainnet.' }
  if (!a || typeof a.owner !== 'string') throw Error('Missing account')
  if (![program, newer].includes(a.owner))
    return { invalid: 'This is not a Solana token mint. Use a mint address, not a wallet or trading pair.' }
  const p = a.data?.parsed
  if (!p) throw Error('Mint not parsed')
  if (p.type !== 'mint' || p.info?.isInitialized === false)
    return { invalid: 'This address is not an initialized token mint. Check the mint address.' }
  const i = p.info,
    e = list(i.extensions),
    meta = e.find((z) => z.extension === 'tokenMetadata')?.state
  if (!/^\d+$/.test(i.supply) || !Number.isInteger(i.decimals)) throw Error('Missing supply')
  return {
    supply: Number(i.supply) / 10 ** i.decimals,
    raw: String(i.supply),
    decimals: i.decimals,
    slot: r.context?.slot,
    program: a.owner,
    mintOff: authority(i.mintAuthority),
    freezeOff: authority(i.freezeAuthority),
    updateOff: authority(meta?.updateAuthority),
    mintKey: pk(i.mintAuthority),
    freezeKey: pk(i.freezeAuthority),
    name: str(meta?.name),
    symbol: str(meta?.symbol, 32),
    extensions: e.map((z) => str(z.extension, 50)),
    hook: pk(e.find((z) => z.extension === 'transferHook')?.state?.programId),
    fee: num(
      e.find((z) => z.extension === 'transferFeeConfig')?.state?.newerTransferFee?.transferFeeBasisPoints,
    ),
    delegate: pk(e.find((z) => z.extension === 'permanentDelegate')?.state?.delegate),
  }
}
async function mint(m: string) {
  try {
    return parseMint(await rpc(rpc1, 'getAccountInfo', [m, params], 2550))
  } catch {
    return parseMint(await rpc('https://solana-rpc.publicnode.com', 'getAccountInfo', [m, params], 2700))
  }
}
async function largest(m: string) {
  const a = await rpc(rpc2, 'getTokenLargestAccounts', [m, { commitment: 'finalized' }], 3200)
  const addresses = list(a.value)
    .filter((x) => valid(x?.address) && Number(x.amount) > 0)
    .slice(0, 20)
    .map((x) => x.address)
  if (!addresses.length) throw Error('No funded accounts returned')
  const b = await rpc(
    rpc2,
    'getMultipleAccounts',
    [addresses, { ...params, minContextSlot: a.context.slot }],
    2550,
  )
  const rows = list(b.value)
    .map((v, k) => {
      const p = v?.data?.parsed?.info,
        t = p?.tokenAmount
      return p?.mint === m && valid(p.owner) && t && /^\d+$/.test(t.amount) && Number(t.amount) > 0
        ? {
            address: addresses[k],
            owner: p.owner,
            raw: String(t.amount),
            amount: Number(t.amount) / 10 ** t.decimals,
          }
        : null
    })
    .filter(Boolean) as Data[]
  if (!rows.length) throw Error('Owners unavailable')
  // Identify a Pump curve from its owner program, never from a token name or suffix.
  const owners = rows.map((x) => x.owner)
  let programs: any[] = []
  try {
    programs = (
      await rpc(
        rpc2,
        'getMultipleAccounts',
        [owners, { encoding: 'base64', dataSlice: { offset: 0, length: 0 }, commitment: 'finalized' }],
        1800,
      )
    ).value
  } catch {}
  return {
    rows: rows.map((x, i) => ({ ...x, curve: programs?.[i]?.owner === pumpId })),
    slot: b.context?.slot,
  }
}
const periods = ['5m', '1h', '6h', '24h']
function jup(a: any, m: string) {
  const v = list(a).find((x) => x?.id === m)
  if (!v) throw Error('Not indexed')
  const au = v.audit || {}
  return {
    name: str(v.name),
    symbol: str(v.symbol, 32),
    program: pk(v.tokenProgram),
    decimals: num(v.decimals),
    supply: num(v.totalSupply),
    creator: pk(v.dev),
    count: num(v.holderCount),
    first: str(v.firstPool?.createdAt),
    launchpad: str(v.launchpad),
    price: num(v.usdPrice),
    cap: num(v.mcap),
    fdv: num(v.fdv),
    liquidity: num(v.liquidity),
    updated: str(v.updatedAt),
    mintOff: yes(au.mintAuthorityDisabled),
    freezeOff: yes(au.freezeAuthorityDisabled),
    sus: yes(au.isSus),
    creatorPct: num(au.devBalancePercentage),
    devMints: num(au.devMints),
    topPct: num(au.topHoldersPercentage),
    stats: Object.fromEntries(
      periods.map((k) => {
        const s = v['stats' + k] || {}
        const bv = num(s.buyVolume),
          sv = num(s.sellVolume)
        return [
          k,
          {
            change: num(s.priceChange),
            buys: num(s.numBuys),
            sells: num(s.numSells),
            traders: num(s.numTraders),
            buyVolume: bv,
            sellVolume: sv,
            volume: bv !== null && sv !== null ? bv + sv : null,
          },
        ]
      }),
    ),
  }
}
export function dex(a: any, m: string) {
  const rows = list(a?.pairs ?? a)
    .filter((p) => p?.chainId === 'solana' && p?.baseToken?.address === m && valid(p?.pairAddress))
    .map((p) => ({
      pair: p.pairAddress,
      dex: str(p.dexId, 40),
      quote: str(p.quoteToken?.symbol, 24),
      name: str(p.baseToken.name),
      symbol: str(p.baseToken.symbol, 32),
      price: num(p.priceUsd),
      liquidity: num(p.liquidity?.usd),
      cap: num(p.marketCap),
      fdv: num(p.fdv),
      created: num(p.pairCreatedAt),
      stats: Object.fromEntries(
        periods.map((k) => {
          const s = k.slice(-1) + k.slice(0, -1)
          return [
            k,
            {
              buys: num(p.txns?.[s]?.buys),
              sells: num(p.txns?.[s]?.sells),
              change: num(p.priceChange?.[s]),
              volume: num(p.volume?.[s]),
            },
          ]
        }),
      ),
    }))
    .sort(
      (a, b) =>
        (b.liquidity || 0) - (a.liquidity || 0) ||
        (b.stats['24h'].volume || 0) - (a.stats['24h'].volume || 0),
    )
  if (!rows.length) throw Error('No base-token pair')
  return { pairs: rows.slice(0, 15) }
}
function rug(v: any, m: string) {
  if (v?.mint !== m || !v.token) throw Error('No matching report')
  const t = v.token,
    d = num(t.decimals),
    mk = v.tokenMeta || {},
    s = num(t.supply)
  const known = v.knownAccounts || {}
  return {
    risksAvailable: Array.isArray(v.risks),
    launches: launchesFromReport(v, v.creator, m),
    name: str(mk.name),
    symbol: str(mk.symbol, 32),
    creator: pk(v.creator),
    count: num(v.totalHolders),
    program: pk(v.tokenProgram),
    decimals: d,
    supply: d != null && s != null ? s / 10 ** d : null,
    mintOff: authority(t.mintAuthority),
    freezeOff: authority(t.freezeAuthority),
    updated: str(v.detectedAt),
    mutable: yes(mk.mutable),
    lp: num(v.lpLockedPct),
    rugged: yes(v.rugged),
    risks: list(v.risks)
      .slice(0, 15)
      .map((x) => ({ level: str(x.level), name: str(x.name), detail: str(x.description, 250) })),
    rows: list(v.topHolders)
      .slice(0, 30)
      .filter(
        (x) =>
          valid(x?.owner) && valid(x?.address) && num(x.uiAmount ?? x.uiAmountString ?? x.amount) !== null,
      )
      .map((x) => ({
        address: x.address,
        owner: x.owner,
        raw:
          (typeof x.amount === 'string' && /^\d+$/.test(x.amount)) ||
          (Number.isSafeInteger(x.amount) && x.amount >= 0)
            ? String(x.amount)
            : undefined,
        amount: num(x.uiAmountString ?? x.uiAmount) ?? (d != null ? Number(x.amount) / 10 ** d : null),
        label: str(known[x.owner]?.name, 60),
        curve: /pump.*bonding curve/i.test(known[x.owner]?.name || ''),
      }))
      .filter((x) => x.amount && Number.isFinite(x.amount) && x.amount > 0),
  }
}
function gecko(v: any, m: string) {
  const a = v?.data?.attributes
  if (a?.address !== m) throw Error('No matching token')
  const p = list(v.included)
    .filter(
      (x) =>
        x.type === 'pool' &&
        x.relationships?.base_token?.data?.id === 'solana_' + m &&
        valid(x?.attributes?.address),
    )
    .map(({ attributes: b, relationships: r }) => ({
      pair: b.address,
      dex: str(r?.dex?.data?.id),
      quote: str(b.name?.split('/')[1]),
      liquidity: num(b.reserve_in_usd),
      price: num(b.base_token_price_usd),
      created: num(Date.parse(b.pool_created_at)),
      stats: Object.fromEntries(
        periods.map((k) => {
          const h = k.slice(-1) + k.slice(0, -1)
          return [
            k,
            {
              buys: num(b.transactions?.[h]?.buys),
              sells: num(b.transactions?.[h]?.sells),
              change: num(b.price_change_percentage?.[h]),
              volume: num(b.volume_usd?.[h]),
            },
          ]
        }),
      ),
    }))
  return {
    name: str(a.name),
    symbol: str(a.symbol, 32),
    decimals: num(a.decimals),
    supply: num(a.normalized_total_supply),
    cap: num(a.market_cap_usd),
    fdv: num(a.fdv_usd),
    price: num(a.price_usd),
    liquidity: num(a.total_reserve_in_usd),
    volume: num(a.volume_usd?.h24),
    pairs: p.slice(0, 12),
  }
}
export async function provider(key: Feed, m: string): Promise<Part> {
  if (!valid(m) || !Object.hasOwn(labels, key)) return { error: 'Invalid request', at: Date.now() }
  try {
    let v
    if (key === 'chain') v = await mint(m)
    else if (key === 'holders') v = await largest(m)
    else v = { dex, jup, gecko, rug }[key](await json(urls(m)[key], key === 'rug' ? 5200 : 4050), m)
    return { at: Date.now(), v }
  } catch (e: any) {
    return { at: Date.now(), error: e?.message || 'Unavailable' }
  }
}
