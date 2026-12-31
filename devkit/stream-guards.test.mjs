import test from 'node:test'
import assert from 'node:assert/strict'
import { PublicKey, SystemProgram } from '@solana/web3.js'
import { TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token'
import {
  attestStreamflow,
  streamV2,
  streamMint,
  readStream,
  verifyCustody,
  verifyFunding,
  withdrawV2,
  STREAM_BASE_FEE,
} from './stream.ts'
import { schedule } from './schedule.ts'
import { attestationFixture, simulateFunding } from './stream-fixture.mjs'

const owner = new PublicKey('AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK')
const recipient = new PublicKey('GLa1Nq7tyf48Yq5iUSfQsg6jp4cmZvj957iLkj6mUWrG')
const mint = new PublicKey('Brayfid4xiRfviwkP4ZPcZkG83e5rmV1HCSMSPj7RZtP')
const terms = schedule({
  amount: '10',
  decimals: 6,
  start: '2027-01-01T00:00:00Z',
  cliff: '2027-01-01T01:00:00Z',
  end: '2027-01-01T02:00:00Z',
})
test('signature guard refuses an unrecognized full executable with matching headers', async (t) => {
  const result = attestationFixture()
  for (const item of result.value) {
    const bytes = Buffer.alloc(item.space)
    Buffer.from(item.data[0], 'base64').copy(bytes)
    item.data[0] = bytes.toString('base64')
  }
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    const { id, params } = JSON.parse(options.body)
    assert.equal(params[1].dataSlice, undefined)
    return Response.json({ id, jsonrpc: '2.0', result })
  })
  await assert.rejects(attestStreamflow(true), /executable differs/)
})

function fixture(program = TOKEN_2022_PROGRAM_ID) {
  const lock = streamV2(owner, recipient, mint, program, terms, 0x12345678)
  const sender = Buffer.alloc(165)
  sender.writeBigUInt64LE(1000000000n, 64)
  const accounts = [
    { lamports: 1e10 },
    { data: [sender.toString('base64'), 'base64'] },
    null,
    null,
    null,
    null,
  ]
  simulateFunding({ instructions: [lock.instruction] }, accounts)
  const read = (i) => ({
    ...accounts[i],
    owner: new PublicKey(accounts[i].owner),
    data: Buffer.from(accounts[i].data[0], 'base64'),
  })
  const meta = read(2),
    escrow = read(3)
  const cost = { networkFee: 5000, before: [null, null], after: [read(4), read(5)] }
  const debit = 1e10 - accounts[0].lamports
  const funding = (sol = debit, tokens = 10050000n) => verifyFunding(lock, meta, escrow, tokens, sol, cost)
  return { lock, meta, escrow, cost, debit, funding }
}

test('program, deployment slot, upgrade authority and oracle must match the pinned deployment', async (t) => {
  let response = attestationFixture()
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.devnet.solana.com')
    const { method, id, params } = JSON.parse(options.body)
    assert.equal(method, 'getMultipleAccounts')
    assert.deepEqual(params[1].dataSlice, { offset: 0, length: 45 })
    return Response.json({ id, jsonrpc: '2.0', result: response })
  })
  await attestStreamflow()
  for (const mutate of [
    (a) => (a[0].executable = false),
    (a) => (a[0].data[0] = ''),
    (a) => (a[1].owner = SystemProgram.programId.toBase58()),
    (a) => a[1].space--,
    (a) => (a[2].owner = owner.toBase58()),
    ...[4, 12, 14].map((offset) => (a) => {
      const bytes = Buffer.from(a[1].data[0], 'base64')
      bytes[offset] ^= 1
      a[1].data[0] = bytes.toString('base64')
    }),
  ]) {
    response = attestationFixture()
    mutate(response.value)
    await assert.rejects(attestStreamflow(), /deployment or fee oracle/)
  }
})

test('fixed devnet fee plus principal and rent reconcile exactly under either token program', () => {
  for (const program of [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
    const { lock, meta, escrow, cost, funding, debit } = fixture(program)
    assert.equal(funding(), 50000n)
    assert.throws(() => funding(debit + 1), /SOL debit/)
    assert.throws(() => funding(debit - 1), /SOL debit/)
    assert.throws(() => funding(debit, 10050001n), /Funding debit/)
    cost.before = cost.after.slice()
    const saved = cost.before.reduce((a, b) => a + b.lamports, 0)
    assert.equal(funding(debit - saved), 50000n)
    cost.before = [null, null]
    cost.rents = { metadata: 1200000, escrow: 320000, ata: 325000 }
    meta.lamports = cost.rents.metadata + STREAM_BASE_FEE
    escrow.lamports = cost.rents.escrow
    for (const token of cost.after) token.lamports = cost.rents.ata
    const actual = meta.lamports + escrow.lamports + 2 * cost.rents.ata + cost.networkFee
    assert.equal(funding(actual), 50000n)
    cost.rents.metadata = 45000000
    meta.lamports = cost.rents.metadata + STREAM_BASE_FEE
    assert.throws(
      () => funding(meta.lamports + escrow.lamports + 2 * cost.rents.ata + cost.networkFee),
      /fee or rent/,
    )
    assert.ok(streamMint(meta).equals(mint))
    assert.equal(lock.nonce, 0x12345678)
  }
})

test('reject altered escrow, treasury, recipient, schedule, permissions and fee data', () => {
  for (const offset of [
    0, 8, 17, 25, 33, 49, 81, 113, 145, 177, 209, 241, 273, 305, 313, 321, 325, 357, 389, 409, 417, 425,
    433, 441, 449, 457, 458, 459, 460, 461, 462, 539, 540, 545, 546, 671, 680, 704, 746, 778,
  ]) {
    const { meta, funding } = fixture()
    meta.data[offset] ^= 1
    assert.throws(() => funding(), undefined, 'metadata offset ' + offset)
  }
  for (const offset of [0, 32, 64, 72, 108, 109, 121, 129]) {
    const { escrow, funding } = fixture()
    escrow.data[offset] ^= 1
    assert.throws(() => funding(), undefined, 'escrow offset ' + offset)
  }
  for (const offset of [0, 32, 64, 72, 108]) {
    const { cost, funding } = fixture()
    cost.after[0].data[offset] ^= 1
    assert.throws(() => funding(), undefined, 'recipient token account offset ' + offset)
  }
})

test('claim lookup rederives the stream PDA and protects the named recipient and treasury', () => {
  const { lock, meta, escrow } = fixture()
  assert.throws(() => readStream(owner, meta, lock.program), /Stream address/)
  assert.throws(() => readStream(lock.stream, meta, TOKEN_PROGRAM_ID), /vesting terms/)
  const recovered = readStream(lock.stream, meta, lock.program)
  assert.equal(recovered.nonce, lock.nonce)
  assert.equal(recovered.fee, 50000n)
  assert.throws(() => verifyCustody(recovered, meta, null), /Escrow/)
  assert.throws(() => withdrawV2(recovered, owner, terms.per), /recipient/)
  assert.throws(() => withdrawV2(recovered, recipient, 0n), /amount/)
  const ix = withdrawV2(recovered, recipient, terms.per)
  assert.equal(ix.data.subarray(0, 8).toString('hex'), 'b712469c946da122')
  assert.equal(ix.data.readBigUInt64LE(8), terms.per)
  assert.deepEqual(
    ix.keys.filter((k) => k.isSigner).map((k) => k.pubkey),
    [recipient],
  )
  assert.ok(ix.keys[2].pubkey.equals(lock.recipientAta))
  assert.ok(ix.keys[6].pubkey.equals(lock.treasuryAta))
  meta.data.writeBigUInt64LE(terms.raw, 17)
  meta.data.writeBigUInt64LE(recovered.fee, 313)
  meta.data[671] = 1
  assert.throws(() => verifyCustody(recovered, meta, escrow), /Escrow/)
  assert.equal(verifyCustody(recovered, meta, null).closed, true)
})
