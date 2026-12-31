import test from 'node:test'
import assert from 'node:assert/strict'
import { watchSigner, walletReadiness } from '../scripts/wallet-readiness'

test('wallet changes invalidate the review immediately and cleanup removes both handlers', (t) => {
  const events = new Map<string, () => void>()
  const provider = {
    on: (e: string, fn: () => void) => events.set(e, fn),
    removeListener: (e: string, fn: () => void) => {
      assert.equal(events.get(e), fn)
      events.delete(e)
    },
  }
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { phantom: { solana: provider } },
  })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window')
  })
  let invalidated = 0
  const release = watchSigner(() => {
    invalidated++
  })
  events.get('accountChanged')!()
  events.get('disconnect')!()
  assert.equal(invalidated, 2)
  release()
  assert.equal(events.size, 0)
})

test('readiness never connects a wallet or approves a transfer and a missing provider is visible', async (t) => {
  let calls = 0
  const flags = { isPhantom: true, connect: () => calls++, signTransaction: () => calls++ }
  const testView = {
    phantom: { solana: flags as typeof flags | undefined },
    localStorage: {
      setItem: () => {
        throw Error('blocked')
      },
      removeItem: () => {},
    },
  }
  for (const [k, v] of [
    ['window', testView],
    ['document', { querySelector: () => null }],
  ] as const) {
    Object.defineProperty(globalThis, k, { configurable: true, value: v })
    t.after(() => {
      Reflect.deleteProperty(globalThis, k)
    })
  }
  t.mock.method(globalThis, 'fetch', async (_u, options) => {
    const req = JSON.parse(String(options?.body))
    assert.equal(req.method, 'getGenesisHash')
    return Response.json({ jsonrpc: '2.0', id: req.id, result: 'other' })
  })
  const results = await walletReadiness()
  assert.equal(results.checks.length, 5)
  assert.equal(results.checks[0].ok, true)
  assert.equal(results.checks[1].ok, false)
  assert.equal(results.checks[3].ok, false)
  assert.equal(results.checks[4].ok, false)
  testView.phantom.solana = undefined
  assert.equal((await walletReadiness()).checks[0].ok, false)
  assert.equal(calls, 0)
})
