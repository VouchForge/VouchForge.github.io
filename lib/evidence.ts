/** Read-only mainnet evidence. Addresses identify accounts, never people. */
export type WalletEvent = {
  signature: string
  slot: number
  at: number | null
  kind: 'transfer' | 'swap' | 'movement' | 'other' | 'failed' | 'unparsed'
  delta: number | null
  exact: string | null
  peer: string | null
  url: string
}
export type Launch = { mint: string; name: string; symbol: string; at: number | null; url: string }
export type WalletEvidence = {
  owner: string
  mint: string
  at: number
  url: string
  sol: number | null
  balance: number | null
  exact: string | null
  raw: string | null
  estimated?: boolean
  decimals: number | null
  slot: number | null
  activity: WalletEvent[]
  launches: Launch[]
  errors: string[]
  sources: { name: string; url: string }[]
}
export type EvidenceOptions = { history?: boolean; activity?: boolean; timeoutMs?: number }

const base58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function valid(s: unknown): s is string {
  if (typeof s !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false
  let n = BigInt(0)
  for (const ch of s) n = n * BigInt(58) + BigInt(base58.indexOf(ch))
  return (
    (s.match(/^1*/)?.[0].length || 0) + (n === BigInt(0) ? 0 : Math.ceil(n.toString(2).length / 8)) === 32
  )
}
const scan = 'https://solscan.io/'
const fullReport = (m: string) => 'https://api.rugcheck.xyz/v1/tokens/' + m + '/report'
const hosts = ['https://api.mainnet.solana.com', 'https://solana-rpc.publicnode.com']
const tokens = [
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
]
const venues = new Set([
  '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
  'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA',
  'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
  'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C',
  'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK',
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8',
])
const auxiliary = new Set([
  'ComputeBudget111111111111111111111111111111',
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
])
const list = (v: unknown): any[] => (Array.isArray(v) ? v : [])
const clean = (v: any, n: number) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')
        .trim()
        .slice(0, n)
    : ''
const sigOK = (s: unknown) => typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(s)
const intOK = (n: any) => Number.isSafeInteger(n) && n >= 0
const rawOK = (s: any) => typeof s === 'string' && /^\d{1,20}$/.test(s)
const decimalsOK = (n: any) => intOK(n) && n <= 255
function when(input: any) {
  const dt = typeof input === 'string' && !/^\d+$/.test(input) ? Date.parse(input) : Number(input)
  const ms = dt < 1e12 ? dt * 1000 : dt
  return Number.isFinite(ms) && ms >= 1e12 && ms < 1e13 ? ms : null
}
// Preserve integer precision for comparisons. Floating point fields are display hints.
function display(raw: bigint, d: number) {
  const negative = raw < BigInt(0),
    s = (negative ? -raw : raw).toString().padStart(d + 1, '0')
  const value = d ? s.slice(0, -d) + '.' + s.slice(-d) : s
  return (negative ? '-' : '') + value.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
}
export function launchesFromReport(report: any, owner: string, mint: string): Launch[] {
  if (!valid(mint) || !valid(owner) || report?.mint !== mint || report?.creator !== owner) return []
  const seen = new Set<string>(),
    out: Launch[] = []
  for (const row of list(report.creatorTokens).slice(0, 100)) {
    const id = row?.mint ?? row?.tokenMint ?? row?.address
    if (!valid(id) || id === mint || seen.has(id) || (row.creator && row.creator !== owner)) continue
    seen.add(id)
    out.push({
      mint: id,
      name: clean(row.name ?? row.tokenMeta?.name, 70),
      symbol: clean(row.symbol ?? row.tokenMeta?.symbol, 24),
      at: when(row.createdAt ?? row.created ?? row.created_at ?? row.createAt ?? row.createdTimestamp),
      url: scan + 'token/' + id,
    })
  }
  return out.sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, 40)
}
function emptyEvent(sig: any): WalletEvent {
  return {
    signature: sig.signature,
    at: when(sig.blockTime),
    slot: sig.slot,
    kind: sig.err ? 'failed' : 'unparsed',
    delta: null,
    exact: null,
    peer: null,
    url: scan + 'tx/' + sig.signature,
  }
}
// Require positive swap evidence from an active recognized program. A transfer to
// an exchange is not proof of a trade. Unclassified deltas stay "movement".
function swapAccounts(tx: any) {
  const active: string[] = [],
    trading = new Set<string>()
  for (const line of list(tx?.meta?.logMessages)) {
    if (typeof line !== 'string') continue
    const hit = /^Program (\w+) invoke \[(\d+)\]$/.exec(line)
    if (hit) {
      active.length = Math.min(+hit[2] || 1, 12) - 1
      active.push(hit[1])
      continue
    }
    if (/^Program \w+ (success|failed)/.test(line)) {
      active.pop()
      continue
    }
    const id = active[active.length - 1]
    if (
      venues.has(id) &&
      /^Program log: Instruction: (?:Buy|Sell|Swap|Route|SharedAccountsRoute|ExactOut|SharedAccountsExactOut)/i.test(
        line,
      )
    )
      trading.add(id)
  }
  const ix = [
    ...list(tx.transaction?.message?.instructions),
    ...list(tx.meta?.innerInstructions).flatMap((x) => list(x?.instructions)),
  ]
  return new Set(ix.filter((x) => trading.has(x?.programId)).flatMap((x) => list(x.accounts)))
}
export function classifyEvent(tx: any, sig: any, owner: string, mint: string): WalletEvent {
  const event = emptyEvent(sig)
  if (sig.err || !tx?.meta || tx.transaction?.signatures?.[0] !== sig.signature || sig.slot !== tx.slot)
    return event
  const meta = tx.meta
  if (meta.err != null) return { ...event, kind: 'failed' }
  if (!Array.isArray(meta.preTokenBalances) || !Array.isArray(meta.postTokenBalances)) return event
  const keys = list(tx.transaction.message?.accountKeys).map((k) => (typeof k === 'string' ? k : k?.pubkey))
  const positions = new Map<string, { amount: bigint; owner: string }>()
  let decimals: number | null = null,
    delta = BigInt(0)
  for (const [rows, sign] of [
    [meta.preTokenBalances, -1],
    [meta.postTokenBalances, 1],
  ] as const) {
    for (const b of rows) {
      if (!b || b.mint !== mint) continue
      const key = keys[b.accountIndex],
        u = b.uiTokenAmount
      if (!valid(key) || !valid(b.owner) || !rawOK(u?.amount) || !decimalsOK(u.decimals)) return event
      if (decimals !== null && decimals !== u.decimals) return event
      decimals = u.decimals
      const change = BigInt(u.amount) * BigInt(sign),
        p = positions.get(key)
      if (p && p.owner !== b.owner) return event
      positions.set(key, { owner: b.owner, amount: (p?.amount ?? BigInt(0)) + change })
      if (b.owner === owner) delta += change
    }
  }
  if (decimals === null || delta === BigInt(0)) return { ...event, kind: 'other' }
  const exact = display(delta, decimals)
  const result: WalletEvent = { ...event, kind: 'movement', delta: Number(exact), exact }
  const trade = swapAccounts(tx)
  if (
    [...positions].some(([account, p]) => p.owner === owner && p.amount !== BigInt(0) && trade.has(account))
  )
    return { ...result, kind: 'swap' }
  // Only a single direct parsed SPL transfer plus optional setup/memo can
  // establish the counterparty. Inner calls and compound transactions do not.
  const direct = list(tx.transaction.message?.instructions).filter((i) => !auxiliary.has(i?.programId))
  if (direct.length !== 1 || !tokens.includes(direct[0]?.programId)) return result
  const parsed = direct[0].parsed,
    t = parsed?.info
  if (!['transfer', 'transferChecked'].includes(parsed?.type) || !t || (t.mint && t.mint !== mint))
    return result
  const source = positions.get(t.source),
    dest = positions.get(t.destination),
    raw = t.amount ?? t.tokenAmount?.amount
  if (
    !source ||
    !dest ||
    source.owner === dest.owner ||
    !rawOK(raw) ||
    -source.amount !== BigInt(raw) ||
    dest.amount !== BigInt(raw)
  )
    return result
  if (owner !== source.owner && owner !== dest.owner) return result
  return { ...result, kind: 'transfer', peer: owner === source.owner ? dest.owner : source.owner }
}
function ownerBalances(rows: unknown, owner: string, mint: string) {
  if (!Array.isArray(rows)) throw Error('Missing token accounts')
  const seen = new Set<string>()
  let sum = BigInt(0),
    biggest = BigInt(-1),
    primary: string | null = null,
    decimals: number | null = null
  for (const row of rows) {
    const a = row?.account,
      p = a?.data?.parsed,
      i = p?.info,
      t = i?.tokenAmount
    if (
      !valid(row?.pubkey) ||
      !tokens.includes(a?.owner) ||
      p?.type !== 'account' ||
      i?.owner !== owner ||
      i?.mint !== mint ||
      !rawOK(t?.amount) ||
      !decimalsOK(t.decimals) ||
      (decimals !== null && t.decimals !== decimals)
    )
      throw Error('Account mismatch')
    if (seen.has(row.pubkey)) continue
    seen.add(row.pubkey)
    const n = BigInt(t.amount)
    decimals = t.decimals
    sum += n
    if (n > biggest) {
      biggest = n
      primary = row.pubkey
    }
  }
  const exact = display(sum, decimals ?? 0)
  return { primary, balance: Number(exact), exact, raw: sum.toString(), decimals }
}

// Top holders are discovery hints. A single finalized RPC read can prove
// completeness only if every atomic unit of supply is accounted for.
function reconciled(report: any, addresses: string[], owner: string, mint: string, rpc?: any) {
  const atomic = (x: any) => (intOK(x) ? String(x) : x)
  const slot = rpc?.context?.slot,
    accounts = rpc?.value
  if (
    rpc &&
    (!intOK(slot) || !slot || !Array.isArray(accounts) || accounts.length !== addresses.length + 1)
  )
    throw Error('Missing account snapshot')
  const root = accounts?.[0],
    parsed = root?.data?.parsed
  const token = rpc ? parsed?.info : report.token,
    program = rpc ? root?.owner : report.tokenProgram
  const decimals = token?.decimals,
    supply = atomic(token?.supply)
  if (
    !tokens.includes(program) ||
    !decimalsOK(decimals) ||
    !rawOK(supply) ||
    BigInt(supply) <= BigInt(0) ||
    (rpc && (parsed?.type !== 'mint' || token?.isInitialized === false))
  )
    throw Error('Invalid mint snapshot')
  let total = BigInt(0),
    sum = BigInt(0),
    largest = BigInt(-1),
    primary: string | null = null
  for (let i = 0; i < addresses.length; i++) {
    const address = addresses[i],
      account = accounts?.[i + 1],
      data = account?.data?.parsed
    const row = rpc ? data?.info : report.topHolders[i]
    const raw = atomic(rpc ? row?.tokenAmount?.amount : row?.amount)
    if (
      !valid(row?.owner) ||
      !rawOK(raw) ||
      (row.mint != null && row.mint !== mint) ||
      (rpc &&
        (account?.owner !== program ||
          data?.type !== 'account' ||
          row.mint !== mint ||
          row.tokenAmount?.decimals !== decimals))
    )
      throw Error('Invalid holder snapshot')
    const n = BigInt(raw)
    total += n
    if (row.owner === owner) {
      sum += n
      if (n > largest) {
        largest = n
        primary = address
      }
    }
  }
  if (total !== BigInt(supply)) throw Error('Incomplete holder coverage')
  const exact = display(sum, decimals)
  return {
    primary,
    balance: Number(exact),
    raw: sum.toString(),
    exact,
    decimals,
    slot: rpc ? slot : null,
    estimated: !rpc,
  }
}

async function readJson(url: string, ms: number, rpc?: { method: string; params: unknown[] }) {
  if (ms <= 0) throw Error('Timed out')
  const ctrl = new AbortController(),
    clock = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: rpc ? { 'Content-Type': 'application/json' } : { Accept: 'application/json' },
      ...(rpc ? { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, ...rpc }) } : {}),
    })
    if (!res.ok) {
      res.body?.cancel().catch(() => {})
      throw Error(res.status === 429 ? 'Rate limited' : 'HTTP ' + res.status)
    }
    const txt = await res.text()
    if (txt.length > 3500000) throw Error('Response too large')
    const json = JSON.parse(txt)
    if (!rpc) return json
    if (json?.error || json?.result == null)
      throw Error(json?.error?.code === 429 ? 'Rate limited' : 'RPC unavailable')
    return json.result
  } catch (e: any) {
    throw Error(
      ctrl.signal.aborted
        ? 'Timed out'
        : /^(?:Rate limited|HTTP \d{3}|RPC unavailable|Response too large)$/.test(e?.message)
          ? e.message
          : 'No usable response',
    )
  } finally {
    clearTimeout(clock)
  }
}
export async function walletEvidence(
  owner: string,
  mint: string,
  options: EvidenceOptions = {},
): Promise<WalletEvidence> {
  const out: WalletEvidence = {
    owner,
    mint,
    at: Date.now(),
    url: '',
    sol: null,
    balance: null,
    exact: null,
    raw: null,
    decimals: null,
    slot: null,
    activity: [],
    launches: [],
    errors: [],
    sources: [],
  }
  if (!valid(owner) || !valid(mint)) {
    out.errors.push('A valid public owner address and token mint are required.')
    return out
  }
  out.url = scan + 'account/' + owner
  const end =
    out.at +
    (Number.isFinite(options.timeoutMs) ? Math.min(15000, Math.max(500, options.timeoutMs!)) : 9000)
  const problems = new Set<string>(),
    used = new Set<string>()
  function problem(scope: string, error: unknown) {
    problems.add(scope + ' · ' + (error instanceof Error ? error.message : 'Unavailable'))
  }
  async function rpc(method: string, params: unknown[], perHost = 2200) {
    let issue: unknown
    for (const host of hosts) {
      try {
        const result = await readJson(host, Math.min(end - Date.now(), perHost), { method, params })
        used.add(host)
        return result
      } catch (e) {
        issue = e
        if (Date.now() >= end) break
      }
    }
    throw issue
  }
  const commitment = 'finalized'
  async function signatures(key: string) {
    try {
      const rows = await rpc('getSignaturesForAddress', [key, { limit: 6, commitment }])
      if (!Array.isArray(rows)) throw Error('No usable response')
      return rows.filter((x) => sigOK(x?.signature) && intOK(x.slot)).slice(0, 6)
    } catch (e) {
      problem(key === owner ? 'Wallet history' : 'Token history', e)
      return []
    }
  }
  let sharedReport: Promise<any> | undefined
  const report = () => (sharedReport ??= readJson(fullReport(mint), Math.min(4800, end - Date.now())))
  const wallet = options.activity !== false ? signatures(owner) : Promise.resolve([])
  const token = (async () => {
    let primary: string | null = null
    try {
      const t = await rpc(
        'getTokenAccountsByOwner',
        [owner, { mint }, { encoding: 'jsonParsed', commitment }],
        1600,
      )
      const { primary: key, ...amounts } = ownerBalances(t.value, owner, mint)
      primary = key
      Object.assign(out, amounts, { slot: intOK(t.context?.slot) ? t.context.slot : null })
    } catch (e) {
      try {
        const v = await report()
        if (
          v?.mint !== mint ||
          !Array.isArray(v.topHolders) ||
          !v.topHolders.length ||
          v.topHolders.length > 99
        )
          throw Error('No matching holders')
        const keys: string[] = v.topHolders.map((h: any) => h?.address)
        if (keys.some((k) => !valid(k) || k === mint)) throw Error('Invalid account list')
        const unique = [...new Set(keys)]
        let snapshot
        try {
          snapshot = await rpc(
            'getMultipleAccounts',
            [[mint, ...unique], { encoding: 'jsonParsed', commitment }],
            1450,
          )
        } catch {
          if (keys.length !== unique.length) throw Error('Duplicate holder accounts')
        }
        const { primary: key, ...amounts } = reconciled(v, unique, owner, mint, snapshot)
        primary = key
        Object.assign(out, amounts)
        out.sources.push({ name: 'RugCheck holder list', url: 'https://rugcheck.xyz/tokens/' + mint })
      } catch (failure) {
        problem('Token balance', e)
        problem('Holder fallback', failure)
      }
    }
    if (primary && options.activity !== false) return await signatures(primary)
    return []
  })()
  const sol = (async () => {
    try {
      const x = await rpc('getBalance', [owner, { commitment }])
      if (!intOK(x?.value)) throw Error('Balance unavailable or imprecise')
      out.sol = x.value / 1e9
    } catch (e) {
      problem('SOL balance', e)
    }
  })()
  const history = (async () => {
    if (options.history === false) return
    try {
      const v = await report()
      if (v?.creator !== owner || v?.mint !== mint) throw Error('No matching creator report')
      if (!Array.isArray(v.creatorTokens)) throw Error('History not supplied')
      out.launches = launchesFromReport(v, owner, mint)
      out.sources.push({ name: 'RugCheck creator history', url: 'https://rugcheck.xyz/tokens/' + mint })
    } catch (e) {
      problem('Prior launches', e)
    }
  })()
  const events = (async () => {
    if (options.activity === false) return
    const [a, b] = await Promise.all([token, wallet])
    const seen = new Set<string>()
    // Keep transaction volume bounded and prioritize the watched mint account.
    const inputs = [...a.slice(0, 4), ...b, ...a.slice(4)]
      .filter((x) => !seen.has(x.signature) && seen.add(x.signature))
      .slice(0, 6)
      .sort((j, k) => k.slot - j.slot)
    out.activity = await Promise.all(
      inputs.map(async (x) => {
        if (x.err) return emptyEvent(x)
        try {
          const tx = await rpc(
            'getTransaction',
            [x.signature, { commitment, encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }],
            1900,
          )
          return classifyEvent(tx, x, owner, mint)
        } catch (e) {
          problem('Transaction detail', e)
          return emptyEvent(x)
        }
      }),
    )
  })()
  await Promise.all([events, sol, token, history])
  for (const h of used) out.sources.push({ name: h === hosts[0] ? 'Solana RPC' : 'PublicNode RPC', url: h })
  out.sources.push(
    { name: 'Solscan wallet', url: out.url },
    { name: 'Solscan token', url: scan + 'token/' + mint },
  )
  out.errors = [...problems]
  out.at = Date.now()
  return out
}
export function compareEvidence(before: WalletEvidence, after: WalletEvidence) {
  const empty = { balanceDelta: null, exactDelta: null, solDelta: null, newEvents: [] as WalletEvent[] }
  if (
    before.owner !== after.owner ||
    before.mint !== after.mint ||
    after.at < before.at ||
    (before.slot != null && after.slot != null && after.slot < before.slot)
  )
    return empty
  const seen = new Set(before.activity.map((x) => x.signature))
  const newEvents = after.activity.filter(
    (x) =>
      !seen.has(x.signature) &&
      (before.slot != null ? x.slot > before.slot : x.at != null && x.at > before.at),
  )
  const solDelta =
    before.sol != null && after.sol != null ? Number((after.sol - before.sol).toFixed(9)) : null
  const d = after.decimals ?? before.decimals
  if (
    before.estimated ||
    after.estimated ||
    !rawOK(before.raw) ||
    !rawOK(after.raw) ||
    (before.decimals != null && after.decimals != null && before.decimals !== after.decimals) ||
    (d == null && (after.raw !== '0' || before.raw !== '0')) ||
    (d != null && !decimalsOK(d))
  )
    return { ...empty, solDelta, newEvents }
  const exactDelta = display(BigInt(after.raw!) - BigInt(before.raw!), d ?? 0)
  return { balanceDelta: Number(exactDelta), exactDelta, solDelta, newEvents }
}

// A watch saves only the last successful balance sample. Failed reads and
// older slots must never displace it, even while the tab is waking up.
type WatchBaseline = Pick<WalletEvidence, 'owner' | 'mint'> &
  Partial<Pick<WalletEvidence, 'raw' | 'decimals' | 'slot' | 'at'>> & { threshold: number }
export function watchChange(previous: WatchBaseline, current: WalletEvidence) {
  if (
    previous.owner !== current.owner ||
    previous.mint !== current.mint ||
    (previous.at != null && previous.at > current.at) ||
    (previous.slot != null && current.slot != null && current.slot < previous.slot)
  )
    return { status: 'stale', alert: null } as const
  if (
    current.estimated ||
    !intOK(current.slot) ||
    !rawOK(current.raw) ||
    current.balance == null ||
    (current.raw !== '0' && !decimalsOK(current.decimals))
  )
    return { status: 'unavailable', alert: null } as const
  const silent = { status: 'ok', alert: null } as const
  if (
    !rawOK(previous.raw) ||
    previous.slot == null ||
    current.slot === previous.slot ||
    !Number.isFinite(previous.threshold) ||
    previous.threshold < 0
  )
    return silent
  const d = current.decimals ?? previous.decimals
  if (!decimalsOK(d) || (previous.raw !== '0' && previous.decimals !== d)) return silent
  const delta = BigInt(current.raw!) - BigInt(previous.raw!)
  if (delta === BigInt(0)) return silent
  // Compare decimal thresholds in atomic units without rounding the observed
  // quantity through a JS number. Support both decimal and exponent notation.
  const [value, power = '0'] = String(previous.threshold).split('e')
  const [whole, frac = ''] = value.split('.')
  const offset = d! + Number(power) - frac.length
  const absolute = delta < BigInt(0) ? -delta : delta
  if (
    absolute * BigInt('1' + '0'.repeat(Math.max(0, -offset))) <
    BigInt(whole + frac) * BigInt('1' + '0'.repeat(Math.max(0, offset)))
  )
    return silent
  return { status: 'ok', alert: display(delta, d!) } as const
}
