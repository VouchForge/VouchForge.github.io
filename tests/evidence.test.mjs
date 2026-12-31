import test from 'node:test'
import assert from 'node:assert/strict'
import {
  walletEvidence,
  compareEvidence,
  watchChange,
  launchesFromReport,
  classifyEvent,
} from '../lib/evidence.ts'
const owner = 'AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK'
const peer = '9z332Pxs4xaz7CdE4sYPEHu9a9qrxcUTkbvMXVo1q1Q8'
const mint = 'C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump'
const one = 'Brayfid4xiRfviwkP4ZPcZkG83e5rmV1HCSMSPj7RZtP'
const two = 'EdTJvPSK4fozP2BseiF8d8uUeptRNpytafVa6J3TovD2'
const other = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
const token = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'
const swap = '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P'
const s = { signature: '1'.repeat(64), err: null, slot: 53, blockTime: 1798670000 }
const account = (pubkey, amount) => ({
  pubkey,
  account: {
    owner: token,
    data: { parsed: { type: 'account', info: { owner, mint, tokenAmount: { amount, decimals: 6 } } } },
  },
})
const bal = (accountIndex, who, amount) => ({
  accountIndex,
  owner: who,
  mint,
  uiTokenAmount: { amount, decimals: 6 },
})
const transfer = {
  programId: token,
  parsed: {
    type: 'transferChecked',
    info: { source: one, destination: two, mint, tokenAmount: { amount: '2500000000000', decimals: 6 } },
  },
}
const activity = () => ({
  slot: 53,
  meta: {
    err: null,
    preTokenBalances: [bal(0, owner, '16218672979906')],
    postTokenBalances: [bal(0, owner, '13718672979906'), bal(1, peer, '2500000000000')],
  },
  transaction: {
    signatures: [s.signature],
    message: { accountKeys: [{ pubkey: one }, { pubkey: two }], instructions: [transfer] },
  },
})
const mock = (t, f) => {
  const saved = globalThis.fetch
  t.after(() => {
    globalThis.fetch = saved
  })
  globalThis.fetch = f
}
test('native transfer requires matched debit, credit, instruction and owner', () => {
  const tx = activity(),
    out = classifyEvent(tx, s, owner, mint),
    inc = classifyEvent(tx, s, peer, mint)
  assert.equal(out.delta, -2500000)
  assert.equal(out.peer, peer)
  assert.equal(out.kind, 'transfer')
  assert.equal(inc.exact, '2500000')
  assert.equal(inc.peer, owner)
  tx.meta.postTokenBalances[1].uiTokenAmount.amount = '5'
  assert.equal(classifyEvent(tx, s, owner, mint).kind, 'movement')
  tx.meta.err = { InstructionError: [1, 'other'] }
  assert.equal(classifyEvent(tx, s, owner, mint).kind, 'failed')
})
test('swap attribution requires matching venue, active log and correct mint account', () => {
  const tx = activity()
  tx.transaction.message.instructions = [{ programId: swap, accounts: [one, two] }]
  assert.equal(classifyEvent(tx, s, owner, mint).kind, 'movement')
  tx.meta.logMessages = [
    'Program ' + swap + ' invoke [1]',
    'Program log: Instruction: Sell',
    'Program ' + swap + ' success',
  ]
  assert.equal(classifyEvent(tx, s, owner, mint).kind, 'swap')
  tx.transaction.message.instructions[0].accounts = [two]
  assert.equal(classifyEvent(tx, s, owner, mint).kind, 'movement')
  assert.equal(classifyEvent(tx, s, owner, other).kind, 'other')
  assert.equal(classifyEvent(tx, { ...s, signature: '2'.repeat(64) }, owner, mint).kind, 'unparsed')
})
test('untrusted creator tokens rejected; duplicates and current mint excluded', () => {
  const report = {
    mint,
    creator: owner,
    creatorTokens: [
      { mint },
      { mint: other, symbol: 'USDC', createdAt: 1798660000 },
      { mint: other },
      { mint: two, creator: peer },
      { mint: 'bad' },
    ],
  }
  const launches = launchesFromReport(report, owner, mint)
  assert.equal(launches.length, 1)
  assert.equal(launches[0].at, 1798660000000)
  assert.deepEqual(launchesFromReport(report, peer, mint), [])
  assert.deepEqual(launchesFromReport(report, owner, other), [])
})
test('independent publicnode fallback, token storage deduplication and missing mint balance', async (t) => {
  let qty = [account(one, '13000000000000000000'), account(two, '1'), account(two, '1')],
    slot = 50
  const sources = new Set()
  mock(t, async (url, options) => {
    sources.add(url)
    if (url.startsWith('https://api.rugcheck.xyz/'))
      return Response.json({ mint, creator: owner, creatorTokens: [{ mint: other }] })
    if (url === 'https://api.mainnet.solana.com') return Response.json({}, { status: 429 })
    const { method, params } = JSON.parse(options.body)
    const result =
      method === 'getBalance'
        ? { value: 1500000000 }
        : method === 'getTokenAccountsByOwner'
          ? { value: qty, context: { slot } }
          : method === 'getSignaturesForAddress'
            ? params[0] === owner
              ? [s]
              : [s]
            : activity()
    return Response.json({ result })
  })
  const first = await walletEvidence(owner, mint)
  assert.equal(first.exact, '13000000000000.000001')
  assert.equal(first.sol, 1.5)
  assert.equal(first.activity.length, 1)
  assert.equal(first.activity[0].kind, 'transfer')
  assert.equal(first.launches.length, 1)
  assert.equal(first.errors.length, 0)
  assert.ok(sources.has('https://solana-rpc.publicnode.com'))
  qty = [account(one, '13000000000000000000')]
  slot++
  const second = await walletEvidence(owner, mint)
  assert.equal(compareEvidence(first, second).exactDelta, '-0.000001')
  qty = []
  slot++
  const zero = await walletEvidence(owner, mint)
  assert.equal(zero.balance, 0)
  assert.equal(zero.exact, '0')
  assert.equal(compareEvidence(second, zero).exactDelta, '-13000000000000')
  assert.equal(compareEvidence(second, first).balanceDelta, null)
  assert.equal(compareEvidence(second, { ...zero, owner: peer }).balanceDelta, null)
})
test('mint or owner mismatch is not a zero; outage is not a sale', async (t) => {
  const row = account(one, '1000')
  row.account.data.parsed.info.owner = peer
  mock(t, async () => Response.json({ result: { value: [row] } }))
  const bad = await walletEvidence(owner, mint, { activity: false, history: false })
  assert.equal(bad.balance, null)
  assert.equal(bad.sol, null)
  assert.ok(bad.errors.some((x) => x.includes('mismatch')))
  assert.equal(compareEvidence({ ...bad, raw: '5', decimals: 0 }, bad).balanceDelta, null)
})
test('invalid inputs never reach providers', async (t) => {
  let calls = 0
  mock(t, async () => {
    calls++
    return Response.json({})
  })
  assert.ok((await walletEvidence(owner, mint + '?')).errors.length)
  assert.ok((await walletEvidence('bad', mint)).errors.length)
  assert.equal(calls, 0)
})
test('partial responses remain visible on timeout', async (t) => {
  mock(t, async (url, opt) => {
    if (opt.body && JSON.parse(opt.body).method === 'getBalance')
      return Response.json({ result: { value: 11e9 } })
    return new Promise((_, reject) => opt.signal.addEventListener('abort', () => reject(Error('abort'))))
  })
  const result = await walletEvidence(owner, mint, { timeoutMs: 500 })
  assert.equal(result.sol, 11)
  assert.equal(result.balance, null)
  assert.ok(result.errors.some((x) => x.includes('Timed out')))
})

test('monitor starts silently, ignores stale data and outages, and catches account closure', () => {
  const w = { owner, mint, threshold: 0 }
  const a = { ...w, at: 1, slot: 1, raw: '6000001', balance: 6.000001, decimals: 6 }
  const b = { ...a, at: 2, slot: 2, raw: '0', balance: 0, decimals: null }
  assert.equal(watchChange(w, a).alert, null)
  assert.equal(watchChange(b, a).status, 'stale')
  assert.equal(watchChange(a, { ...b, mint: other }).status, 'stale')
  assert.equal(watchChange(a, { ...b, raw: null, balance: null }).status, 'unavailable')
  assert.equal(watchChange(a, { ...b, slot: null }).status, 'unavailable')
  assert.equal(watchChange(a, { ...b, slot: 1 }).alert, null)
  assert.equal(watchChange(a, b).alert, '-6.000001')
  assert.equal(watchChange(b, { ...a, at: 3, slot: 3 }).alert, '6.000001')
  assert.equal(watchChange(a, { ...a, at: 2, slot: 2 }).alert, null)
})
test('threshold comparisons preserve atomic precision, including small scientific notation', () => {
  const a = { owner, mint, threshold: 100000000, at: 1, slot: 1, raw: '0', balance: 0, decimals: 9 }
  const b = { ...a, at: 2, slot: 2, raw: '99999999999999999', balance: 100000000 }
  assert.equal(watchChange(a, b).alert, null)
  assert.equal(watchChange(a, { ...b, raw: '100000000000000000' }).alert, '100000000')
  assert.equal(
    watchChange({ ...a, threshold: 1e-9 }, { ...b, raw: '1', balance: 1e-9 }).alert,
    '0.000000001',
  )
  assert.equal(watchChange({ ...a, threshold: 1.5e-9 }, { ...b, raw: '1', balance: 1e-9 }).alert, null)
})

test('a blocked owner RPC uses a single finalized mint and accounts snapshot plus wallet history', async (t) => {
  const report = {
    mint,
    creator: owner,
    creatorTokens: [{ mint: other }],
    tokenProgram: token,
    token: { supply: 3000000, decimals: 6 },
    topHolders: [
      { address: one, amount: 1000000, owner },
      { address: two, amount: 2000000, owner: peer },
    ],
  }
  const root = {
    owner: token,
    data: { parsed: { type: 'mint', info: { decimals: 6, supply: '3000000' } } },
  }
  const a = account(one, '1500001').account,
    b = account(two, '1499999').account
  b.data.parsed.info.owner = peer
  let reports = 0,
    snapshots = 0
  mock(t, async (url, opt) => {
    if (!opt.body) {
      reports++
      return Response.json(report)
    }
    const { method, params } = JSON.parse(opt.body)
    if (method === 'getTokenAccountsByOwner') return new Response('', { status: 403 })
    if (method === 'getMultipleAccounts') {
      snapshots++
      assert.deepEqual(params, [[mint, one, two], { encoding: 'jsonParsed', commitment: 'finalized' }])
      return Response.json({ result: { value: [root, a, b], context: { slot: 77 } } })
    }
    const result =
      method === 'getBalance' ? { value: 1e9 } : method === 'getSignaturesForAddress' ? [s] : activity()
    return Response.json({ result })
  })
  const x = await walletEvidence(owner, mint)
  assert.equal(x.slot, 77)
  assert.equal(x.exact, '1.500001')
  assert.equal(x.estimated, false)
  assert.equal(snapshots, 1)
  assert.equal(reports, 1)
  assert.equal(x.launches.length, 1)
  assert.equal(x.activity[0].kind, 'transfer')
  b.data.parsed.info.mint = other
  assert.equal((await walletEvidence(owner, mint)).balance, null)
  b.data.parsed.info.mint = mint
  root.data.parsed.info.supply = '3000001'
  assert.equal((await walletEvidence(owner, mint)).balance, null)
})

test('RugCheck-only balances require exact atomic coverage and never trigger a change', async (t) => {
  const report = {
    mint,
    tokenProgram: token,
    token: { supply: '3000000', decimals: 6 },
    topHolders: [
      { address: one, amount: '1000000', owner },
      { address: two, amount: 2000000, owner: peer },
    ],
  }
  mock(t, async (url, opt) => (opt.body ? new Response('', { status: 403 }) : Response.json(report)))
  const poll = () => walletEvidence(owner, mint, { history: false, activity: false })
  const x = await poll()
  assert.equal(x.estimated, true)
  assert.equal(x.slot, null)
  assert.equal(x.raw, '1000000')
  const baseline = { ...x, threshold: 0, estimated: false, slot: 7, raw: '5' }
  assert.equal(watchChange(baseline, x).alert, null)
  assert.equal(compareEvidence(baseline, x).exactDelta, null)
  assert.equal(watchChange({ ...x, threshold: 0 }, baseline).alert, null)
  report.token.supply = '3000001'
  assert.equal((await poll()).balance, null)
  report.token.supply = '3000000'
  report.topHolders[1].address = one
  assert.equal((await poll()).balance, null)
})
