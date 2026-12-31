import test from 'node:test'
import assert from 'node:assert/strict'
import { PublicKey } from '@solana/web3.js'
import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID as TOKEN } from '@solana/spl-token'
import { template, review, check } from './treasury.mjs'

// Offline public-key fixtures. No wallets, key material or external requests.
function fixture(rentCollector = false) {
  const plan = template()
  plan.timeLockSeconds = 800
  plan.vaultIndex = 3
  const program = new PublicKey(plan.program),
    mint = new PublicKey(plan.mint)
  let index = 1
  const address = () => {
    while (index < 256) {
      const k = new PublicKey(Buffer.alloc(32, index++))
      if (PublicKey.isOnCurve(k)) return k
    }
    throw Error('Fixture unavailable')
  }
  const create = address()
  const [gov, bump] = PublicKey.findProgramAddressSync(
    [Buffer.from('multisig'), Buffer.from('multisig'), create.toBuffer()],
    program,
  )
  const [vault] = PublicKey.findProgramAddressSync(
    [Buffer.from('multisig'), gov.toBuffer(), Buffer.from('vault'), Buffer.of(plan.vaultIndex)],
    program,
  )
  plan.multisig = gov.toBase58()
  plan.vault = vault.toBase58()
  plan.pactTokenAccount = getAssociatedTokenAddressSync(mint, vault, true, TOKEN).toBase58()
  const layout = Buffer.alloc(231)
  layout.set([224, 116, 121, 186, 68, 161, 79, 236])
  layout.set(create.toBuffer(), 8)
  layout.writeUInt16LE(2, 72)
  layout.writeUInt32LE(plan.timeLockSeconds, 74)
  layout[94] = Number(rentCollector)
  if (rentCollector) layout.set(address().toBuffer(), 95)
  const at = rentCollector ? 127 : 95
  layout[at] = bump
  layout.writeUInt32LE(3, at + 1)
  const roles = [['Initiate', 'Vote'], ['Execute', 'Vote'], ['Vote']]
  for (let i = 0; i < 3; i++) {
    const key = address()
    plan.members[i] = { address: key.toBase58(), roles: roles[i] }
    layout.set(key.toBuffer(), at + 5 + i * 33)
    layout[at + 37 + i * 33] = [3, 6, 2][i]
  }
  const mintData = Buffer.alloc(82)
  mintData[44] = 6
  mintData[45] = 1
  const tokenData = Buffer.alloc(165)
  tokenData.set(mint.toBuffer())
  tokenData.set(vault.toBuffer(), 32)
  tokenData[108] = 1
  tokenData.writeBigUInt64LE(1000000n, 64)
  const account = (owner, data) => ({ executable: false, owner, data, lamports: 9000000 })
  const value = [account(program, layout), null, account(TOKEN, mintData), account(TOKEN, tokenData)]
  const rpc = {
    getGenesisHash: async () => '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d',
    getMultipleAccountsInfoAndContext: async (keys, cfg) => {
      assert.equal(cfg.commitment, 'finalized')
      assert.deepEqual(
        keys.map((k) => k.toBase58()),
        [plan.multisig, plan.vault, plan.mint, plan.pactTokenAccount],
      )
      return { context: { slot: 99 }, value }
    },
    getProgramAccounts: async (k, cfg) => {
      assert.ok(k.equals(program))
      assert.equal(cfg.minContextSlot, 99)
      assert.equal(cfg.filters[1].memcmp.bytes, plan.multisig)
      assert.equal(cfg.filters[2].memcmp.offset, 72)
      return { context: { slot: 100 }, value: [] }
    },
  }
  return { plan, rpc, value, layout, tokenData }
}

test('treasury template makes no member, vault or lock choices', () => {
  const a = template()
  assert.equal(a.members.length, 3)
  assert.ok(a.members.every((m) => !m.address && !m.roles.length))
  assert.equal(a.vaultIndex, null)
  assert.equal(a.timeLockSeconds, null)
  assert.throws(() => review(a))
})

test('offline plan rejects wrong destination, threshold, roles, network and extra keys', () => {
  for (const mutate of [
    (p) => (p.multisig = p.vault),
    (p) => (p.vaultIndex = 4),
    (p) => (p.pactTokenAccount = p.multisig),
    (p) => (p.threshold = 1),
    (p) => (p.network = 'devnet'),
    (p) => (p.members[1].address = p.members[0].address),
    (p) => (p.members[1].address = p.vault),
    (p) => (p.members[2].roles = []),
    (p) => (p.members[0].roles = ['Vote']),
    (p) => (p.members[2].nickname = 'unexpected'),
  ]) {
    const { plan } = fixture()
    mutate(plan)
    assert.throws(() => review(plan))
  }
})

test('verified policy compares both rent collector layouts and recognizes an absent token account', async () => {
  for (const option of [true, false]) {
    const { plan, rpc, value } = fixture(option)
    plan.members.reverse()
    const result = await check(plan, rpc)
    assert.equal(result.status, 'PUBLIC_FIELDS_MATCH')
    assert.equal(result.rawPactBalance, '1000000')
    value[3] = null
    assert.equal((await check(plan, rpc)).status, 'TOKEN_ACCOUNT_ABSENT')
  }
})

test('requires matching governance, custody, network and finalized spending limit evidence', async () => {
  for (const mutate of [
    (f) => (f.layout[0] = 1),
    (f) => (f.layout[40] = 1),
    (f) => (f.layout[72] = 1),
    (f) => (f.layout[74] = 0),
    (f) => (f.layout[95] ^= 1),
    (f) => (f.layout[96] = 2),
    (f) => (f.layout[132] = 1),
    (f) => (f.layout[100] ^= 1),
    (f) => (f.value[0].owner = TOKEN),
    (f) => (f.value[2].data[0] = 1),
    (f) => (f.tokenData[32] ^= 1),
    (f) => (f.tokenData[108] = 2),
    (f) => (f.tokenData[72] = 1),
    (f) => (f.rpc.getGenesisHash = async () => 'devnet'),
    (f) => (f.rpc.getProgramAccounts = async () => ({ context: { slot: 100 }, value: [{}] })),
    (f) => (f.rpc.getProgramAccounts = async () => ({ context: { slot: 98 }, value: [] })),
    (f) =>
      (f.rpc.getProgramAccounts = async () => {
        throw Error('RPC unavailable')
      }),
  ]) {
    const f = fixture()
    mutate(f)
    await assert.rejects(check(f.plan, f.rpc))
  }
})

test('a proposal without a treasury can only be reviewed offline', async () => {
  const { plan } = fixture()
  plan.multisig = plan.vault = plan.pactTokenAccount = ''
  assert.equal(review(plan).members.size, 3)
  await assert.rejects(check(plan, {}), /all three public addresses/)
})
