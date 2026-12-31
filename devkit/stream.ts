/** Minimal Solana client for Streamflow's public, fixed-rate create_v2 ABI.
 * Reference interface at https://github.com/streamflow-finance/js-sdk
 * No token approvals, partner referral, transfer hooks or additional signers.
 */
import { Buffer } from 'buffer';
import { PublicKey, SYSVAR_RENT_PUBKEY, SystemProgram, TransactionInstruction } from '@solana/web3.js';
import { ASSOCIATED_TOKEN_PROGRAM_ID, getAssociatedTokenAddressSync } from '@solana/spl-token';
import type { schedule } from './schedule.js';

const programId = new PublicKey('HqDGZjaVRXJ9MGRQEw7qDc2rAr6iH1n1kAQdCZaCMfMZ');
const treasury = new PublicKey('5SEpbdjFK5FxwTvfsGMXVQTD2v4M2c5tyRTxhdsPkgDw');
const withdrawor = new PublicKey('wdrwhnCv4pzW8beKsbPa4S2UDZrXenjg16KJdKSpb5u');
const oracle = new PublicKey('Aa2JJfFzUN3V54DXUHRBJowFw416xfZHpPk9DaNy3iYs');
type Plan = ReturnType<typeof schedule>;

export function streamV2(owner: PublicKey, recipient: PublicKey, mint: PublicKey, program: PublicKey, terms: Plan) {
  const ataFor = (who: PublicKey) => getAssociatedTokenAddressSync(mint, who, true, program);
  const ata = ataFor(owner);
  const seed = Buffer.from(crypto.getRandomValues(new Uint8Array(4)));
  const [stream] = PublicKey.findProgramAddressSync([Buffer.from('strm-met'), mint.toBuffer(), owner.toBuffer(), seed], programId);
  const [escrow] = PublicKey.findProgramAddressSync([Buffer.from('strm'), stream.toBuffer()], programId);

  // Account positions are fixed by the program. With no partner, positions 9 and 10 repeat the sender pair.
  const accounts = [owner, ata, recipient, stream, escrow, ataFor(recipient), treasury, ataFor(treasury),
    withdrawor, owner, ata, mint, oracle, SYSVAR_RENT_PUBKEY, programId, program, ASSOCIATED_TOKEN_PROGRAM_ID, SystemProgram.programId];
  const keys = accounts.map((pubkey, i) => ({ pubkey, isSigner: i === 0, isWritable: i < 11 }));
  // 8-byte Anchor discriminator + six u64s + flags + name + frequency + flags + u32 nonce + padding.
  const data = Buffer.alloc(150);
  data.write('d6904cec5f8b31b4', 0, 'hex');
  const termsBytes = [terms.start, terms.raw, terms.period, terms.per, terms.cliff, 0];
  termsBytes.forEach((v, i) => data.writeBigUInt64LE(BigInt(v), 8 + i * 8));
  // Zero initializes ALL cancellation, auto-withdrawal, transfer, top-up, pause and update flags.
  data.write('PactLaunch devnet vesting', 62, 'utf8');
  data.writeBigUInt64LE(BigInt(terms.period), 126);
  data.writeUInt32LE(seed.readUInt32BE(0), 136); // PDA seed is big-endian, instruction field is little-endian.
  const instruction = new TransactionInstruction({ keys, programId, data });
  return { instruction, ata, stream, escrow, mint, program, owner, recipient, terms };
}

export type Stream = ReturnType<typeof streamV2>;

/** Validate simulated contract terms against the review, independently of reported wallet debits. */
export function verifyStream(lock: Stream, metadata: { owner: PublicKey; data: Buffer }) {
  const d = metadata.data;
  const addressAt = (offset: number, expected: PublicKey) => d.subarray(offset, offset + 32).equals(expected.toBuffer());
  const valid = programId.equals(metadata.owner) && d.length >= 541
    && addressAt(49, lock.owner) && addressAt(113, lock.recipient) && addressAt(177, lock.mint)
    && addressAt(209, lock.escrow) && d.readBigUInt64LE(33) === BigInt(lock.terms.end)
    && d.subarray(409, 463).equals(lock.instruction.data.subarray(8, 62))
    && d[539] === 0 && d[540] === 0;
  if (!valid) throw Error('The simulated vesting terms differ from this preview.');
}
