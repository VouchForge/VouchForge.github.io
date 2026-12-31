// Offline devnet RPC fixtures. No runtime module imports this file.
import { PublicKey } from '@solana/web3.js'
import { AccountLayout, TOKEN_2022_PROGRAM_ID } from '@solana/spl-token'
const loader = 'BPFLoaderUpgradeab1e11111111111111111111111'
export function attestationFixture() {
  const account = (owner, executable, space, data) => ({ owner, executable, space, data: [data, 'base64'] })
  return {
    context: { slot: 495912730 },
    value: [
      account(loader, true, 36, 'AgAAAMkILz+yF6jZgRArQSnttr/IfKBZNGSNsBdM5ahalIFp'),
      account(loader, false, 1064957, 'AwAAABkHjx0AAAAAAfClU/iQ0ivEdOKqZHZ0bdxTnxXT5xanV9HC4fJ0FJxu'),
      account(
        'pardoTarcc6HKsPcbXkVycxsJsoN9QEzrdHgVdHAGY3',
        false,
        10000,
        'CgAAAAaFGaCCAHdu4wgcVdZ0QymbmLWLfNBVR68oe0eLqsmyQEIPAICWmAAK',
      ),
    ],
  }
}

// [payer, sender ATA, stream, escrow, recipient ATA, treasury ATA] in RPC format.
export function simulateFunding(tx, accounts) {
  const ix = tx.instructions[0],
    key = (i) => ix.keys[i].pubkey
  const d = Buffer.alloc(1104),
    principal = ix.data.readBigUInt64LE(16),
    fee = principal / 200n
  const period = ix.data.readBigUInt64LE(24),
    units = ix.data.readBigUInt64LE(32)
  const end = ix.data.readBigUInt64LE(40) + period * (principal / units)
  d.writeBigUInt64LE(4n, 0)
  d[8] = 4
  d.writeBigUInt64LE(1798758000n, 9)
  d.writeBigUInt64LE(end, 33)
  for (const [i, offset] of [
    [0, 49],
    [1, 81],
    [2, 113],
    [5, 145],
    [11, 177],
    [4, 209],
    [6, 241],
    [7, 273],
    [9, 325],
    [10, 357],
    [0, 746],
  ])
    key(i).toBuffer().copy(d, offset)
  d.writeBigUInt64LE(fee, 305)
  d.writeFloatLE(0.5, 321)
  ix.data.copy(d, 409, 8, 126)
  d.writeBigUInt64LE(period < 30n ? 30n : period, 527)
  d[545] = 1
  ix.data.copy(d, 546, 136, 140)
  d.writeUInt32LE(10000000, 704)
  d.writeUInt32LE(2500000, 709)
  const seed = Buffer.alloc(4)
  seed.writeUInt32BE(d.readUInt32LE(546))
  d[778] = PublicKey.findProgramAddressSync(
    [Buffer.from('strm-met'), key(11).toBuffer(), key(0).toBuffer(), seed],
    ix.programId,
  )[1]
  const makeAccount = (owner, lamports, data) => ({
    owner: owner.toBase58(),
    lamports,
    executable: false,
    data: [data.toString('base64'), 'base64'],
  })
  const token = (owner, amount, associated) => {
    const extra = associated && key(15).equals(TOKEN_2022_PROGRAM_ID)
    const data = Buffer.alloc(AccountLayout.span + (extra ? 5 : 0))
    key(11).toBuffer().copy(data, 0)
    owner.toBuffer().copy(data, 32)
    data.writeBigUInt64LE(amount, 64)
    data[108] = 1
    if (extra) data.set([2, 7, 0, 0, 0], 165)
    return makeAccount(key(15), extra ? 2074080 : 2039280, data)
  }
  accounts[2] = makeAccount(ix.programId, 18574720, d)
  accounts[3] = token(key(4), principal + fee, false)
  accounts[4] = token(key(2), 0n, true)
  accounts[5] = fee > 0n ? token(key(6), 0n, true) : null
  accounts[0].lamports -= 5000 + accounts.slice(2, 6).reduce((s, x) => s + (x?.lamports || 0), 0)
  const sender = Buffer.from(accounts[1].data[0], 'base64')
  sender.writeBigUInt64LE(sender.readBigUInt64LE(64) - principal - fee, 64)
  accounts[1].data[0] = sender.toString('base64')
  return accounts
}
