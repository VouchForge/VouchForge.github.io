/** Minimal Solana client for Streamflow's public, fixed-rate create_v2 ABI.
 * Reference interface at https://github.com/streamflow-finance/js-sdk
 * No token approvals, partner referral, transfer hooks or additional signers.
 */
import { Buffer } from 'buffer';
import {
  type AccountInfo,
  PublicKey,
  SYSVAR_RENT_PUBKEY,
  SystemProgram,
  TransactionInstruction,
} from '@solana/web3.js';
import {
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  unpackAccount,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import type { schedule } from './schedule.js';

const programId = new PublicKey('HqDGZjaVRXJ9MGRQEw7qDc2rAr6iH1n1kAQdCZaCMfMZ');
const treasury = new PublicKey('5SEpbdjFK5FxwTvfsGMXVQTD2v4M2c5tyRTxhdsPkgDw');
const withdrawor = new PublicKey('wdrwhnCv4pzW8beKsbPa4S2UDZrXenjg16KJdKSpb5u');
const oracle = new PublicKey('Aa2JJfFzUN3V54DXUHRBJowFw416xfZHpPk9DaNy3iYs');
type Account = AccountInfo<Buffer>;
type Plan = ReturnType<typeof schedule>;

export function streamV2(
  owner: PublicKey,
  recipient: PublicKey,
  mint: PublicKey,
  program: PublicKey,
  terms: Plan,
  nonce?: number,
) {
  if (!program.equals(TOKEN_PROGRAM_ID) && !program.equals(TOKEN_2022_PROGRAM_ID))
    throw Error('Unsupported token program.');
  if (nonce !== undefined && (!Number.isSafeInteger(nonce) || nonce < 0 || nonce > 0xffffffff))
    throw Error('Invalid stream nonce.');
  const ataFor = (who: PublicKey) => getAssociatedTokenAddressSync(mint, who, true, program);
  const ata = ataFor(owner);
  const seed = Buffer.alloc(4);
  if (nonce === undefined) crypto.getRandomValues(seed);
  else seed.writeUInt32BE(nonce);
  const [stream, bump] = PublicKey.findProgramAddressSync(
    [Buffer.from('strm-met'), mint.toBuffer(), owner.toBuffer(), seed],
    programId,
  );
  const [escrow] = PublicKey.findProgramAddressSync([Buffer.from('strm'), stream.toBuffer()], programId);

  // Account positions are fixed by the program. With no partner, positions 9 and 10 repeat the sender pair.
  const accounts = [
    owner,
    ata,
    recipient,
    stream,
    escrow,
    ataFor(recipient),
    treasury,
    ataFor(treasury),
    withdrawor,
    owner,
    ata,
    mint,
    oracle,
    SYSVAR_RENT_PUBKEY,
    programId,
    program,
    ASSOCIATED_TOKEN_PROGRAM_ID,
    SystemProgram.programId,
  ];
  const keys = accounts.map((pubkey, i) => ({ pubkey, isSigner: i === 0, isWritable: i < 11 }));
  // 8-byte Anchor discriminator + six u64s + flags + name + frequency + flags + u32 nonce + padding.
  const data = Buffer.alloc(150);
  data.write('d6904cec5f8b31b4', 0, 'hex');
  const termsBytes = [terms.start, terms.raw, terms.period, terms.per, terms.cliff, 0];
  termsBytes.forEach((v, i) => data.writeBigUInt64LE(BigInt(v), 8 + i * 8));
  // Zero initializes ALL cancellation, auto-withdrawal, transfer, top-up, pause and update flags.
  data.write('VouchForge devnet vesting', 62, 'utf8');
  data.writeBigUInt64LE(BigInt(terms.period), 126);
  data.writeUInt32LE(seed.readUInt32BE(0), 136); // PDA seed is big-endian, instruction field is little-endian.
  const instruction = new TransactionInstruction({ keys, programId, data });
  return {
    instruction,
    ata,
    stream,
    escrow,
    mint,
    program,
    owner,
    recipient,
    terms,
    nonce: seed.readUInt32BE(0),
    bump,
    recipientAta: accounts[5],
    treasuryAta: accounts[7],
  };
}

export type Stream = ReturnType<typeof streamV2>;

// SDK @streamflow/stream 13.5.0, Solana streamLayout and create_v2 / withdraw IDL.
// Only our fixed-rate, non-cancellable devnet format is accepted. Unexpected
// versions or policy changes require a new release review.
const programData = 'EXkBmmUF8d64usEuC8kZJq3rA2A3Tf5WUchM5QaTwh2Y';
const loader = 'BPFLoaderUpgradeab1e11111111111111111111111';
const upgradeAuthority = new PublicKey('HCP4jd677aMUGhEXRYWkdKXHGd3LcyidHJWWxdb9TxLM');
const oracleOwner = 'pardoTarcc6HKsPcbXkVycxsJsoN9QEzrdHgVdHAGY3';
const deploymentSlot = 495912729n;
export const STREAM_SOL_CAP = 50_000_000;
export const STREAM_BASE_FEE = 10_000_000;

// Fetch the complete executable before asking for a signature and again before broadcast.
// Preview and status reads only need the deployment headers. The independent program
// suite pins its own digest so a change to either pin requires explicit review.
const pinnedExecutable = '754f9e87aeeee22af0d34a9e99e0b7e8286e5f47febad42b395865124a99fc83';
export async function attestStreamflow(full = false) {
  const id = 1;
  const response = await fetch('https://api.devnet.solana.com', {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15_000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id,
      method: 'getMultipleAccounts',
      params: [
        [programId.toBase58(), programData, oracle.toBase58()],
        {
          commitment: 'confirmed',
          encoding: 'base64',
          ...(full ? {} : { dataSlice: { offset: 0, length: 45 } }),
        },
      ],
    }),
  });
  if (!response.ok) throw Error('Could not check the Streamflow devnet deployment.');
  const { result, error, jsonrpc, id: responseId } = await response.json();
  const [program, data, fees] = Array.isArray(result?.value) ? result.value : [];
  const bytes = (item: any) =>
    item?.data?.[1] === 'base64' && typeof item.data[0] === 'string'
      ? Buffer.from(item.data[0], 'base64')
      : Buffer.alloc(0);
  const p = bytes(program),
    d = bytes(data);
  if (
    error ||
    jsonrpc !== '2.0' ||
    id !== responseId ||
    !Number.isSafeInteger(result?.context?.slot) ||
    BigInt(result.context.slot) < deploymentSlot ||
    program?.owner !== loader ||
    program.executable !== true ||
    p.length !== 36 ||
    p.readUInt32LE(0) !== 2 ||
    !p.subarray(4).equals(new PublicKey(programData).toBuffer()) ||
    data?.owner !== loader ||
    data.executable !== false ||
    data.space !== 1064957 ||
    d.length !== (full ? 1064957 : 45) ||
    d.readUInt32LE(0) !== 3 ||
    d.readBigUInt64LE(4) !== deploymentSlot ||
    d[12] !== 1 ||
    !d.subarray(13, 45).equals(upgradeAuthority.toBuffer()) ||
    fees?.owner !== oracleOwner ||
    fees.executable !== false ||
    fees.space !== 10000 ||
    bytes(fees).length !== (full ? 10000 : 45)
  )
    throw Error(
      'Streamflow devnet deployment or fee oracle differs from the reviewed version. Signing stopped.',
    );
  if (full) {
    const hash = await crypto.subtle.digest('SHA-256', Uint8Array.from(d.subarray(45)));
    if (Buffer.from(hash).toString('hex') !== pinnedExecutable)
      throw Error('Streamflow executable differs from the reviewed binary. Signing stopped.');
  }
}

function checkedData(metadata: Account) {
  const d = metadata.data;
  if (
    !metadata.owner.equals(programId) ||
    metadata.executable ||
    d.length !== 1104 ||
    d.readBigUInt64LE(0) !== 4n ||
    d[8] !== 4 ||
    d[545] !== 1
  )
    throw Error('Unknown Streamflow devnet account or version.');
  return d;
}

export function streamMint(metadata: Account) {
  return new PublicKey(checkedData(metadata).subarray(177, 209));
}

/** Bind immutable terms, all destinations, fee policy and administrative rights. */
export function verifyStream(lock: Stream, metadata: Account) {
  const d = checkedData(metadata);
  const addressAt = (offset: number, expected: PublicKey) =>
    d.subarray(offset, offset + 32).equals(expected.toBuffer());
  const fee = d.readBigUInt64LE(305),
    withdrawn = d.readBigUInt64LE(17),
    feeWithdrawn = d.readBigUInt64LE(313);
  const closed = d[671] === 1;
  const valid =
    addressAt(49, lock.owner) &&
    addressAt(81, lock.ata) &&
    addressAt(113, lock.recipient) &&
    addressAt(145, lock.recipientAta) &&
    addressAt(177, lock.mint) &&
    addressAt(209, lock.escrow) &&
    addressAt(241, treasury) &&
    addressAt(273, lock.treasuryAta) &&
    addressAt(325, lock.owner) &&
    addressAt(357, lock.ata) &&
    addressAt(746, lock.owner) &&
    d.readUInt32LE(546) === lock.nonce &&
    d[778] === lock.bump &&
    d.readBigUInt64LE(25) === 0n &&
    d.readBigUInt64LE(33) === BigInt(lock.terms.end) &&
    d.subarray(409, 527).equals(lock.instruction.data.subarray(8, 126)) &&
    d[539] === 0 &&
    d[540] === 0 &&
    d.subarray(672, 704).every((n) => n === 0) &&
    d[713] === 0 &&
    d.subarray(714, 746).every((n) => n === 0) &&
    d.subarray(779, 819).every((n) => n === 0) &&
    d.readUInt32LE(704) === STREAM_BASE_FEE &&
    d.readFloatLE(321) === 0.5 &&
    fee === lock.terms.raw / 200n &&
    d.subarray(389, 409).every((n) => n === 0) &&
    withdrawn <= lock.terms.raw &&
    feeWithdrawn <= fee &&
    d[671] <= 1 &&
    closed === (withdrawn === lock.terms.raw) &&
    (!closed || feeWithdrawn === fee);
  if (!valid) throw Error('The simulated vesting terms differ from this preview.');
  return { ...lock, fee, withdrawn, feeWithdrawn, closed };
}

/** Recover by stream address. Derive mint, sender, nonce and schedule directly
 * from the account, then verify the address and accounts against those terms. */
export function readStream(stream: PublicKey, metadata: Account, program: PublicKey) {
  const d = checkedData(metadata);
  const at = (offset: number) => new PublicKey(d.subarray(offset, offset + 32));
  const start = Number(d.readBigUInt64LE(409)),
    cliff = Number(d.readBigUInt64LE(441)),
    end = Number(d.readBigUInt64LE(33)),
    period = Number(d.readBigUInt64LE(425)),
    per = d.readBigUInt64LE(433),
    raw = d.readBigUInt64LE(417);
  if (
    ![start, cliff, end, period].every(Number.isSafeInteger) ||
    start > cliff ||
    cliff >= end ||
    end > 8640000000000 ||
    period < 1 ||
    raw === 0n ||
    per === 0n ||
    raw % per !== 0n ||
    (raw / per) * BigInt(period) !== BigInt(end - cliff)
  )
    throw Error('Unsupported fixed-rate schedule.');
  const terms = { start, cliff, end, period, per, raw, installments: Number(raw / per) };
  const lock = streamV2(at(49), at(113), at(177), program, terms, d.readUInt32LE(546));
  if (!lock.stream.equals(stream)) throw Error('Stream address does not match its sender, mint and nonce.');
  return verifyStream(lock, metadata);
}

function checkedToken(lock: Stream, key: PublicKey, owner: PublicKey, account: Account) {
  const token = unpackAccount(key, account, lock.program);
  if (
    account.executable ||
    !token.isInitialized ||
    token.isFrozen ||
    token.isNative ||
    !token.mint.equals(lock.mint) ||
    !token.owner.equals(owner) ||
    token.delegate !== null ||
    token.delegatedAmount !== 0n ||
    token.closeAuthority !== null
  )
    throw Error('Unexpected token account custody or permissions.');
  return token.amount;
}

/** At the final withdrawal the program closes the escrow, retaining metadata. */
export function verifyCustody(lock: Stream, metadata: Account, escrow: Account | null) {
  const state = verifyStream(lock, metadata);
  const remaining = state.terms.raw - state.withdrawn + state.fee - state.feeWithdrawn;
  const empty =
    !escrow ||
    (escrow.lamports === 0 &&
      escrow.data.length === 0 &&
      !escrow.executable &&
      escrow.owner.equals(SystemProgram.programId));
  if (state.closed ? !empty : !escrow || checkedToken(lock, lock.escrow, lock.escrow, escrow) !== remaining)
    throw Error('Escrow balance or closing state differs from the verified stream.');
  return state;
}

type FundingCost = {
  before: [Account | null, Account | null];
  after: [Account, Account | null];
  networkFee: number;
  rents?: { metadata: number; escrow: number; ata: number };
};

/** Check exactly which accounts received the principal, fees and SOL rent.
 * The devnet creation fee is already part of the metadata account's lamports. */
export function verifyFunding(
  lock: Stream,
  metadata: Account,
  escrow: Account,
  debit: bigint,
  debitLamports: number,
  cost: FundingCost,
) {
  const state = verifyCustody(lock, metadata, escrow);
  if (state.withdrawn || state.feeWithdrawn || state.closed || debit !== lock.terms.raw + state.fee)
    throw Error('Funding debit does not equal principal plus the devnet fee.');
  // Supply network rent quotes in live simulations. Local LiteSVM uses the
  // deterministic SDK rent schedule in the offline test fixtures.
  const rents = cost.rents ?? {
    metadata: 8_574_720,
    escrow: 2_039_280,
    ata: lock.program.equals(TOKEN_2022_PROGRAM_ID) ? 2_074_080 : 2_039_280,
  };
  if (
    ![rents.metadata, rents.escrow, rents.ata].every(
      (n) => Number.isSafeInteger(n) && n > 0 && n <= STREAM_SOL_CAP,
    ) ||
    !Number.isSafeInteger(cost.networkFee) ||
    cost.networkFee < 0 ||
    cost.networkFee > 100_000 ||
    metadata.lamports !== rents.metadata + STREAM_BASE_FEE ||
    escrow.lamports !== rents.escrow ||
    !Number.isSafeInteger(debitLamports) ||
    debitLamports > STREAM_SOL_CAP
  )
    throw Error('Unexpected Streamflow fee or rent. Request a new review.');
  let expected = metadata.lamports + escrow.lamports + cost.networkFee;
  const rent = rents.ata;
  for (const i of [0, 1] as const) {
    const before = cost.before[i],
      after = cost.after[i];
    const key = i ? lock.treasuryAta : lock.recipientAta;
    const owner = i ? treasury : lock.recipient;
    if (i === 1 && !state.fee && !before && (!after || (!after.lamports && !after.data.length))) continue;
    if (!after || after.lamports !== (before?.lamports ?? rent))
      throw Error('Unexpected associated token account rent.');
    const previous = before ? checkedToken(lock, key, owner, before) : 0n;
    // Self-vesting uses the sender ATA as its destination. The only allowed
    // balance change in that case is the separately verified creation debit.
    const delta = lock.ata.equals(key) ? debit : 0n;
    if (checkedToken(lock, key, owner, after) + delta !== previous)
      throw Error('Unexpected token balance change during funding.');
    if (!before) expected += after.lamports;
  }
  if (expected !== debitLamports) throw Error('Streamflow SOL debit differs from the verified rent and fees.');
  return state.fee;
}

/** Manual exact-amount withdrawal with the designated recipient as sole signer. */
export function withdrawV2(lock: Stream, owner: PublicKey, amount: bigint) {
  if (!lock.recipient.equals(owner)) throw Error('Only the recorded recipient can claim this stream.');
  if (amount <= 0n || amount > lock.terms.raw) throw Error('Invalid withdrawal amount.');
  const data = Buffer.alloc(26);
  data.write('b712469c946da122', 0, 'hex');
  data.writeBigUInt64LE(amount, 8);
  const accounts = [
    owner,
    lock.recipient,
    lock.recipientAta,
    lock.stream,
    lock.escrow,
    treasury,
    lock.treasuryAta,
    lock.owner,
    lock.ata,
    lock.mint,
    lock.program,
  ];
  const keys = accounts.map((pubkey, i) => ({ pubkey, isSigner: i === 0, isWritable: i < 10 }));
  return new TransactionInstruction({ programId, keys, data });
}
