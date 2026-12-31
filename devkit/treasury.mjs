// Node-only owner review. Public reads only. No wallet or transaction builder.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import bs58 from 'bs58'
import { Connection, PublicKey, SystemProgram } from '@solana/web3.js'
import {
  getAssociatedTokenAddressSync,
  TOKEN_2022_PROGRAM_ID as TOKEN,
  unpackMint,
  unpackAccount,
} from '@solana/spl-token'

const SQUADS = new PublicKey('SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf')
const VFORG = new PublicKey('C1UFdNPCQwecqTwkDacrSWXzrwBipf6qEJL4Hxznpump')
const GENESIS = '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d'
const PREFIX = Buffer.from('multisig')
const roles = new Map([
  ['Initiate', 1],
  ['Vote', 2],
  ['Execute', 4],
])
const fixed = { network: 'mainnet-beta', mint: VFORG.toBase58(), program: SQUADS.toBase58(), threshold: 2 }
export function template() {
  return {
    ...fixed,
    members: Array.from({ length: 3 }, () => ({ address: '', roles: [] })),
    timeLockSeconds: null,
    multisig: '',
    vaultIndex: null,
    vault: '',
    pactTokenAccount: '',
  }
}
class ReviewError extends Error {}
function requireCheck(ok, message) {
  if (!ok) throw new ReviewError(message)
}
function exact(x, sample) {
  requireCheck(
    x &&
      Object.keys(x).sort().join('|') === Object.keys(sample).sort().join('|') &&
      Object.keys(sample).every((k) => Object.hasOwn(x, k)),
    'Use only the public template fields.',
  )
}
function key(s) {
  requireCheck(
    typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s),
    'Expected a public Solana address.',
  )
  const k = new PublicKey(s)
  requireCheck(k.toBase58() === s && !k.equals(PublicKey.default), 'Invalid public address.')
  return k
}
export function review(plan) {
  exact(plan, template())
  requireCheck(
    Object.entries(fixed).every(([k, v]) => plan[k] === v),
    'Expected the mainnet VFORG 2-of-3 policy.',
  )
  requireCheck(
    Number.isInteger(plan.timeLockSeconds) &&
      plan.timeLockSeconds >= 0 &&
      plan.timeLockSeconds <= 0xffffffff,
    'Specify the agreed time lock in seconds.',
  )
  requireCheck(
    Number.isInteger(plan.vaultIndex) && plan.vaultIndex >= 0 && plan.vaultIndex <= 255,
    'Specify a vault index from 0 to 255.',
  )
  requireCheck(Array.isArray(plan.members) && plan.members.length === 3, 'Three members required.')
  const members = new Map()
  for (const member of plan.members) {
    exact(member, { address: '', roles: [] })
    const a = key(member.address)
    requireCheck(
      PublicKey.isOnCurve(a) &&
        !members.has(member.address) &&
        !a.equals(VFORG) &&
        !a.equals(SQUADS) &&
        !a.equals(TOKEN),
      'Use distinct public signer addresses.',
    )
    const r = member.roles
    requireCheck(
      Array.isArray(r) &&
        r.includes('Vote') &&
        new Set(r).size === r.length &&
        r.every((x) => roles.has(x)),
      'Each member must vote. Verify role names.',
    )
    members.set(
      member.address,
      r.reduce((n, x) => n | roles.get(x), 0),
    )
  }
  requireCheck(
    [...members.values()].reduce((a, b) => a | b, 0) === 7,
    'Both Initiate and Execute must be represented.',
  )
  if (plan.multisig === '' && plan.vault === '' && plan.pactTokenAccount === '') return { members }
  const multisig = key(plan.multisig)
  const [vault] = PublicKey.findProgramAddressSync(
    [PREFIX, multisig.toBuffer(), Buffer.from('vault'), Buffer.from([plan.vaultIndex])],
    SQUADS,
  )
  const ata = getAssociatedTokenAddressSync(VFORG, vault, true, TOKEN)
  requireCheck(
    !PublicKey.isOnCurve(multisig) && !multisig.equals(vault) && vault.equals(key(plan.vault)),
    'Check governance and vault addresses separately.',
  )
  requireCheck(
    ata.equals(key(plan.pactTokenAccount)),
    'Token-2022 account does not match the vault and VFORG.',
  )
  return { multisig, vault, ata, members }
}

// Squads v4 SDK 2.1.4, generated Multisig account (Anchor / Borsh).
function governance(account, plan, { multisig, members }) {
  requireCheck(
    account && !account.executable && account.owner.equals(SQUADS),
    'Missing Squads governance account.',
  )
  const d = account.data
  requireCheck(
    d.length >= 100 && d.subarray(0, 8).equals(Buffer.from([224, 116, 121, 186, 68, 161, 79, 236])),
    'Unexpected governance layout.',
  )
  const [pda, bump] = PublicKey.findProgramAddressSync([PREFIX, PREFIX, d.subarray(8, 40)], SQUADS)
  requireCheck(
    pda.equals(multisig) && d.subarray(40, 72).equals(Buffer.alloc(32)),
    'Check multisig derivation and external configuration authority.',
  )
  requireCheck(
    d.readUInt16LE(72) === 2 && d.readUInt32LE(74) === plan.timeLockSeconds,
    'Threshold or time lock differs.',
  )
  const offset = 95 + 32 * d[94] // optional rent collector
  requireCheck(
    d[94] <= 1 && d.length >= offset + 104 && d[offset] === bump && d.readUInt32LE(offset + 1) === 3,
    'Invalid account bump, layout or member count.',
  )
  const expected = new Map(members)
  for (let i = 0; i < 3; i++) {
    const at = offset + 5 + 33 * i,
      address = new PublicKey(d.subarray(at, at + 32)).toBase58()
    requireCheck(
      expected.get(address) === d[at + 32] && expected.delete(address),
      'On-chain membership or role mismatch.',
    )
  }
}
export async function check(plan, connection) {
  const config = review(plan)
  requireCheck(config.multisig, 'Supply all three public addresses before the on-chain check.')
  const { multisig, vault, ata } = config
  requireCheck((await connection.getGenesisHash()) === GENESIS, 'Unexpected network.')
  const commitment = 'finalized'
  const accounts = await connection.getMultipleAccountsInfoAndContext([multisig, vault, VFORG, ata], {
    commitment,
  })
  const slot = accounts.context.slot
  requireCheck(
    Number.isSafeInteger(slot) && slot > 0 && accounts.value.length === 4,
    'Missing finalized account data.',
  )
  const [gov, wallet, mint, token] = accounts.value
  governance(gov, plan, config)
  requireCheck(
    wallet === null ||
      (!wallet.executable && wallet.owner.equals(SystemProgram.programId) && !wallet.data.length),
    'Unexpected vault account.',
  )
  const state = unpackMint(VFORG, mint, TOKEN)
  requireCheck(
    !mint.executable &&
      state.isInitialized &&
      !state.freezeAuthority &&
      !state.mintAuthority &&
      state.decimals === 6,
    'Unexpected VFORG mint state.',
  )
  let balance = null
  if (token !== null) {
    const a = unpackAccount(ata, token, TOKEN)
    requireCheck(
      !token.executable &&
        a.owner.equals(vault) &&
        a.mint.equals(VFORG) &&
        a.isInitialized &&
        !a.isFrozen &&
        !a.delegate &&
        !a.delegatedAmount &&
        !a.closeAuthority &&
        !a.isNative,
      'Review the VFORG token account controls.',
    )
    balance = a.amount.toString()
  }
  // Independent spending limits can authorize transfers outside the voting threshold.
  const limits = await connection.getProgramAccounts(SQUADS, {
    commitment,
    withContext: true,
    minContextSlot: slot,
    dataSlice: { offset: 0, length: 0 },
    filters: [
      { memcmp: { offset: 0, bytes: bs58.encode(Buffer.from([10, 201, 27, 160, 218, 195, 222, 152])) } },
      { memcmp: { offset: 8, bytes: plan.multisig } },
      { memcmp: { offset: 72, bytes: bs58.encode(Buffer.from([plan.vaultIndex])) } },
    ],
  })
  requireCheck(
    Number.isSafeInteger(limits.context.slot) &&
      limits.context.slot >= slot &&
      Array.isArray(limits.value) &&
      !limits.value.length,
    'Vault spending limits present or check incomplete.',
  )
  return {
    status: token ? 'PUBLIC_FIELDS_MATCH' : 'TOKEN_ACCOUNT_ABSENT',
    accountsSlot: slot,
    limitsSlot: limits.context.slot,
    rawPactBalance: balance,
    plan,
    notice: 'Public data only. Human control, proposals and authorization require separate review.',
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2)
    if (!args.length) console.log(JSON.stringify(template(), null, 2))
    else {
      requireCheck(
        args.length === 2 && ['--review', '--check'].includes(args[0]),
        'Use --review or --check and a public plan JSON file.',
      )
      const plan = JSON.parse(readFileSync(args[1], 'utf8'))
      const reviewed = review(plan)
      const out =
        args[0] === '--review'
          ? { status: reviewed.multisig ? 'OFFLINE_ONLY' : 'MEMBERS_ONLY', plan }
          : await check(
              plan,
              new Connection('https://api.mainnet-beta.solana.com', {
                disableRetryOnRateLimit: true,
                fetch: (url, options) =>
                  fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) }),
              }),
            )
      console.log(JSON.stringify(out, null, 2))
      if (out.status === 'TOKEN_ACCOUNT_ABSENT') process.exitCode = 2
    }
  } catch (error) {
    console.error(
      'Review incomplete.',
      error instanceof ReviewError
        ? error.message
        : 'Check the public JSON file, addresses and RPC availability.',
    )
    process.exitCode = 1
  }
}
