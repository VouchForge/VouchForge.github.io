// Read-only public fixture. No wallet, test secret, transaction construction or submission.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { readFileSync } from 'node:fs'
import { Transaction } from '@solana/web3.js'
import bs58 from 'bs58'
import { inspectStream } from './devnet.mjs'

const data = JSON.parse(readFileSync(new URL('./devnet-evidence.json', import.meta.url), 'utf8'))
const worker = 'wdrwhnCv4pzW8beKsbPa4S2UDZrXenjg16KJdKSpb5u'
const treasury = '5SEpbdjFK5FxwTvfsGMXVQTD2v4M2c5tyRTxhdsPkgDw'
const streamflow = 'HqDGZjaVRXJ9MGRQEw7qDc2rAr6iH1n1kAQdCZaCMfMZ'
const rpc = async (method, params, attempt = 0) => {
  // Pace transaction history reads on the shared RPC and honor backoff. Never replay a write.
  if (method === 'getTransaction') await delay(1300)
  const response = await fetch('https://api.devnet.solana.com', {
    method: 'POST',
    redirect: 'error',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(20000),
  })
  if (response.status === 429 && attempt < 2) {
    const wait = Number(response.headers.get('Retry-After'))
    if (Number.isFinite(wait) && wait <= 60) {
      await delay(Math.max(12 * (attempt + 1), wait) * 1000)
      return rpc(method, params, attempt + 1)
    }
  }
  assert.ok(response.ok, 'Devnet RPC HTTP ' + response.status)
  const reply = await response.json()
  assert.ok(!reply.error && reply.result != null, 'Devnet data unavailable for ' + method)
  return reply.result
}
assert.equal(await rpc('getGenesisHash', []), 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
assert.equal(new Set(data.txs.map((t) => t.signature)).size, 14)
for (const token of data.tokens) {
  let net = [0n, 0n, 0n]
  for (const r of data.txs.filter((t) => t.mint === token.mint)) {
    const tx = await rpc('getTransaction', [
      r.signature,
      { commitment: 'finalized', encoding: 'base64', maxSupportedTransactionVersion: 0 },
    ])
    assert.equal(tx.slot, r.slot)
    assert.equal(tx.meta.err, null)
    const signed = Transaction.from(Buffer.from(tx.transaction[0], 'base64'))
    assert.equal(bs58.encode(signed.signature), r.signature)
    assert.ok(signed.verifySignatures())
    assert.equal(
      signed.feePayer.toBase58(),
      r.action === 'claim' ? data.beneficiary : r.action === 'settle' ? worker : data.issuer,
    )
    if (r.debitLamports !== undefined)
      assert.equal(tx.meta.preBalances[0] - tx.meta.postBalances[0], r.debitLamports)
    if (r.stream) {
      assert.ok(
        signed.instructions.some(
          (ix) =>
            ix.programId.toBase58() === streamflow && ix.keys.some((k) => k.pubkey.toBase58() === r.stream),
        ),
      )
    }
    const delta = [data.issuer, data.beneficiary, treasury].map((owner) => {
      const balance = (arr) =>
        arr
          .filter((b) => b.mint === r.mint && b.owner === owner)
          .reduce((n, b) => n + BigInt(b.uiTokenAmount.amount), 0n)
      return balance(tx.meta.postTokenBalances) - balance(tx.meta.preTokenBalances)
    })
    if (r.action === 'launch') assert.deepEqual(delta, [100000001n, 0n, 0n])
    if (r.action === 'claim') assert.equal(delta[1], 1000000n)
    if (r.action === 'vesting') {
      const principal = BigInt(token.streams.find((s) => s.address === r.stream).principal) * 1000000n
      assert.equal(delta[0], -principal - principal / 200n)
    }
    net = net.map((n, i) => n + delta[i])
    console.log(token.standard, r.slot, r.action, 'verified')
  }
  assert.deepEqual(net, [83920001n, 16000000n, 80000n])
  for (const s of token.streams) {
    const v = await inspectStream(s.address)
    assert.deepEqual(
      [v.mint, v.sender, v.recipient, v.total, v.withdrawn, v.remaining, v.closed],
      [token.mint, data.issuer, data.beneficiary, s.principal, s.principal, '0', true],
    )
    console.log(token.standard, v.stream, 'fully settled')
  }
}
