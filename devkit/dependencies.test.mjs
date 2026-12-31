import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Connection, PublicKey } from '@solana/web3.js'
import { createMintToCheckedInstruction, decodeMintToCheckedInstruction } from '@solana/spl-token'
import { u64, u64be, u128, u128be } from '@solana/buffer-layout-utils'

// Exercise the actual SPL layouts and web3.js RPC integration after the two
// scoped dependency overrides. No network, wallet or signature is needed.
test('SPL integer codecs preserve full precision, byte order and offsets, and reject overflow', () => {
  for (const [layout, bytes, bigEndian] of [
    [u64(), 8, false],
    [u64be(), 8, true],
    [u128(), 16, false],
    [u128be(), 16, true],
  ]) {
    const limit = 1n << BigInt(8 * bytes)
    for (const amount of [0n, 1n, 0x0123456789abcdefn, limit - 1n]) {
      const dest = Buffer.alloc(bytes + 2, 0xa5)
      const expected = Buffer.from(amount.toString(16).padStart(bytes * 2, '0'), 'hex')
      if (!bigEndian) expected.reverse()
      assert.equal(layout.encode(amount, dest, 1), bytes)
      assert.deepEqual(dest, Buffer.concat([Buffer.of(0xa5), expected, Buffer.of(0xa5)]))
      assert.equal(layout.decode(dest, 1), amount)
    }
    for (const n of [-1n, limit]) assert.throws(() => layout.encode(n, Buffer.alloc(bytes)), RangeError)
  }
})

test('SPL MintToChecked encodes one amount above Number precision with the correct decimals', () => {
  const key = (n) => new PublicKey(Buffer.alloc(32, n))
  const amount = 0xfedcba9876543210n
  const ix = createMintToCheckedInstruction(key(1), key(2), key(3), amount, 6)
  assert.equal(ix.data.toString('hex'), '0e1032547698badcfe06')
  assert.equal(decodeMintToCheckedInstruction(ix).data.amount, amount)
})

test('web3.js accepts the upgraded JSON-RPC client and correlates response IDs', async () => {
  const calls = []
  const connection = new Connection('https://rpc.invalid', {
    fetch: async (_url, { body }) => {
      const call = JSON.parse(body)
      calls.push(call)
      return Response.json({ jsonrpc: '2.0', id: call.id, result: 100 + calls.length })
    },
  })
  assert.equal(await connection.getBlockHeight('finalized'), 101)
  assert.equal(await connection.getBlockHeight('confirmed'), 102)
  for (const call of calls) {
    assert.equal(call.jsonrpc, '2.0')
    assert.equal(call.method, 'getBlockHeight')
    assert.equal(typeof call.id, 'string')
    assert.ok(call.id.length)
  }
  assert.notEqual(calls[0].id, calls[1].id)
  assert.deepEqual(
    calls.map((c) => c.params),
    [[{ commitment: 'finalized' }], [{ commitment: 'confirmed' }]],
  )
})
