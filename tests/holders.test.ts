import test from 'node:test'
import assert from 'node:assert/strict'
import { holderSnapshot, VFORG, USDC, program, newer, provider } from '../lib/feeds'
import { scan } from '../lib/client'
import { explain } from '../lib/report'
import { owners } from '../lib/baseline'

const addresses = [owners.A, owners.B]
function bank(m = VFORG, token = newer, amounts = ['30', '70'], supply = '100') {
  const account = (type: string, info: object) => ({
    owner: token,
    executable: false,
    data: { parsed: { type, info } },
  })
  return {
    context: { slot: 23 },
    value: [
      account('mint', { isInitialized: true, decimals: 0, supply }),
      ...amounts.map((amount, i) =>
        account('account', {
          mint: m,
          owner: owners.C,
          state: i === 0 ? 'frozen' : 'initialized',
          tokenAmount: { amount, decimals: 0 },
        }),
      ),
    ],
  }
}
test('same-slot supply reconciles exactly, including u64 values and several accounts per owner', () => {
  for (const p of [newer, program]) {
    const raw = '18446744073709551615'
    const v = holderSnapshot(
      VFORG,
      addresses,
      bank(VFORG, p, ['18446744073709551614', '1'], raw),
      'largest',
      23,
    )
    const r = explain(VFORG, { chain: { at: 1, v: { raw: '1', supply: 1 } }, holders: { at: 2, v } })
    assert.equal(r.complete, true)
    assert.equal(r.holders.length, 1)
    assert.equal(r.holders[0].raw, raw)
    assert.equal(r.holderSlot, 23)
    assert.equal(explain(VFORG, { holders: { at: 2, v, fallbackAt: 1 } }).complete, false)
  }
})
test('provider-only rows and one missing atomic unit cannot qualify as reconciled', () => {
  const v = holderSnapshot(
    VFORG,
    addresses,
    bank(VFORG, program, ['18446744073709551613', '1'], '18446744073709551615'),
    'rug',
  )
  assert.equal(explain(VFORG, { holders: { at: 1, v } }).complete, false)
  const chain = { at: 1, v: { supply: 100, raw: '100' } }
  const rug = { at: 2, v: { rows: [{ owner: owners.A, amount: 100, raw: '100' }] } }
  assert.equal(explain(VFORG, { chain, rug }).complete, false)
})
test('reject stale, duplicate, malformed, wrong-program and wrong-mint data before counting a feed', () => {
  const read = (b: any, keys = addresses) => holderSnapshot(VFORG, keys, b, 'rug', 23)
  assert.throws(() => read(bank(), [owners.A, owners.A]))
  assert.throws(() => read(bank(), [VFORG, owners.B]))
  assert.throws(() => read(bank(USDC)))
  assert.throws(() => read(bank(VFORG, newer, ['99', '2'])))
  assert.throws(() => read(bank(VFORG, newer, ['0', '0'])))
  assert.throws(() => read(bank(VFORG, newer, ['30', '-1'])))
  assert.throws(() => read(bank(VFORG, newer, ['30', '70'], '18446744073709551616')))
  for (const change of [
    (b: any) => (b.context.slot = 22),
    (b: any) => b.value.pop(),
    (b: any) => (b.value[0].data.parsed.info.isInitialized = false),
    (b: any) => (b.value[1].owner = program),
    (b: any) => (b.value[1].executable = true),
    (b: any) => (b.value[1].data.parsed.type = 'mint'),
    (b: any) => (b.value[1].data.parsed.info.owner = 'no'),
    (b: any) => (b.value[1].data.parsed.info.tokenAmount.decimals = 1),
    (b: any) => (b.value[1].data.parsed.info.state = 'uninitialized'),
  ]) {
    const b = bank()
    change(b)
    assert.throws(() => read(b))
  }
  const b: any = bank()
  b.value[1] = null
  assert.equal(read(b).rows.length, 1)
})
test('index route reads funded accounts at or after the index slot and verifies ownership', async (t) => {
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    const { method, params } = JSON.parse(opts.body)
    if (method === 'getTokenLargestAccounts')
      return Response.json({
        result: { context: { slot: 22 }, value: addresses.map((address) => ({ address })) },
      })
    if (params[1].encoding === 'base64')
      return Response.json({ result: { context: { slot: 24 }, value: [null] } })
    assert.equal(params[1].minContextSlot, 22)
    return Response.json({ result: bank() })
  })
  const p = await provider('holders', VFORG)
  assert.equal(p.v?.discovery, 'largest')
  assert.equal(p.v?.rows[0].owner, owners.C)
})
test('a throttled index uses one fresh report for addresses only and a new finalized RPC response for owners', async (t) => {
  let reports = 0,
    reads = 0
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (String(url).includes('api.rugcheck.xyz')) {
      reports++
      return Response.json({
        mint: VFORG,
        token: { decimals: 0 },
        risks: [{ name: 'Creator history', level: 'danger' }],
        topHolders: [...addresses, addresses[0]].map((address) => ({
          address,
          owner: owners.A,
          amount: 999,
        })),
      })
    }
    const { method, params } = JSON.parse(opts.body || '{}')
    if (method === 'getMultipleAccounts' && params[1].encoding === 'jsonParsed') {
      reads++
      assert.deepEqual(params[0], [VFORG, ...addresses])
      assert.equal(params[1].commitment, 'finalized')
      return Response.json({ result: bank() })
    }
    return new Response(null, { status: 429 })
  })
  const b = await scan(VFORG, () => {})
  assert.equal(reports, 1)
  assert.equal(reads, 1)
  assert.equal(b.holders?.v?.discovery, 'rug')
  const r = explain(VFORG, b)
  assert.equal(r.riskCount, 1)
  assert.equal(r.risks[0].level, 'danger')
  assert.equal(r.complete, true)
  assert.equal(r.holders[0].amount, 100)
  assert.equal(r.holders[0].owner, owners.C)
})
test('a recent transaction supplies unranked addresses when neither index has data', async (t) => {
  const signature = '1'.repeat(64)
  t.mock.method(globalThis, 'fetch', async (_url, opts) => {
    const { method, params } = JSON.parse(opts.body)
    if (method === 'getSignaturesForAddress')
      return Response.json({ result: [{ signature, slot: 22, err: null }] })
    if (method === 'getTransaction')
      return Response.json({
        result: {
          slot: 22,
          transaction: {
            signatures: [signature],
            message: { accountKeys: addresses.map((pubkey) => ({ pubkey })) },
          },
          meta: {
            err: null,
            postTokenBalances: [
              { mint: USDC, accountIndex: 0, uiTokenAmount: { amount: '9' } },
              { mint: VFORG, accountIndex: 1, uiTokenAmount: { amount: '1' } },
            ],
          },
        },
      })
    if (method === 'getMultipleAccounts' && params[1].encoding === 'jsonParsed') {
      assert.deepEqual(params[0], [USDC, addresses[0]])
      assert.equal(params[1].minContextSlot, 22)
      return Response.json({ result: bank(USDC, program, ['7']) })
    }
    return new Response(null, { status: 403 })
  })
  const holders = await provider('holders', USDC, Promise.resolve({ at: 3, v: { rows: [] } }))
  const r = explain(USDC, { holders })
  assert.equal(r.activitySample, true)
  assert.equal(r.complete, false)
  assert.equal(r.concentration, null)
  assert.equal(r.holders[0].amount, 7)
})
test('an unavailable RPC never promotes indexer balances or stale hints to a new feed', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 403 }))
  const hints = { at: 2, v: { rows: [{ address: owners.A, amount: 100, owner: owners.C }] } }
  for (const p of [hints, { ...hints, fallbackAt: 1 }]) {
    const result = await provider('holders', VFORG, Promise.resolve(p))
    assert.equal(result.v, undefined)
    assert.ok(result.error)
  }
})
