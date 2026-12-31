// Node SDK. Builds unsigned instructions only. It cannot sign or send a transaction.
import {createHash} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {Connection, PublicKey, SystemProgram, TransactionInstruction} from '@solana/web3.js';

export const RPC = 'https://api.devnet.solana.com';
export const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
export const PLACEHOLDER = new PublicKey('6QmkJtm23fQf14aFj6vVi6Pk8KC91wx58xa9mQ9kAa48');
const marker = new PublicKey('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU');
const classic = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const extended = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
export const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest();
const tag = (label: string) => digest(Buffer.from(label, 'utf8')).subarray(0,8);
const key = (pubkey: PublicKey, isSigner = false, isWritable = false) => ({ pubkey, isSigner, isWritable });

export type Plan =
  | {kind: 'vesting', start: bigint, cliff: bigint, end: bigint}
  | {kind: 'timelock', release: bigint}
  | {kind: 'bond', submitBy: bigint, reviewBy: bigint, verifier: PublicKey, statement: Uint8Array};

function uint(value: bigint): Buffer {
  if (typeof value !== 'bigint') throw Error('Expected bigint');
  const bytes = Buffer.alloc(8);
  bytes.writeBigUInt64LE(value);
  return bytes;
}

function timestamp(value: bigint) {
  if (value < 0n || value >= 2n ** 63n) throw Error('Invalid Unix time');
  return uint(value);
}

function commitment(value: Uint8Array) {
  const bytes = Buffer.from(value);
  if (bytes.length !== 32 || bytes.equals(Buffer.alloc(32))) throw Error('Expected a nonzero 32-byte digest');
  return bytes;
}

function signerAddress(value: PublicKey) {
  if (!PublicKey.isOnCurve(value) || value.equals(PublicKey.default)) throw Error('Expected a wallet address');
}

function encode(plan: Plan, owner: PublicKey, beneficiary: PublicKey): Buffer {
  switch (plan.kind) {
    case 'vesting':
      if (!(plan.start <= plan.cliff && plan.cliff <= plan.end && plan.start < plan.end)) throw Error('Invalid vesting schedule');
      return Buffer.concat([Buffer.of(0), timestamp(plan.start), timestamp(plan.cliff), timestamp(plan.end)]);
    case 'timelock':
      return Buffer.concat([Buffer.of(1), timestamp(plan.release)]);
    case 'bond':
      signerAddress(plan.verifier);
      if (plan.verifier.equals(owner) || plan.verifier.equals(beneficiary) || owner.equals(beneficiary))
        throw Error('Bond participants must be distinct');
      if (plan.submitBy >= plan.reviewBy) throw Error('Invalid bond deadlines');
      return Buffer.concat([Buffer.of(2),timestamp(plan.submitBy), timestamp(plan.reviewBy),
        plan.verifier.toBuffer(), commitment(plan.statement)]);
    default:
      throw Error('Unknown plan');
  }
}

export function addresses(program: PublicKey, owner: PublicKey, mint: PublicKey, nonce: bigint) {
  const [lock, bump] = PublicKey.findProgramAddressSync(
    [Buffer.from('lock'), owner.toBuffer(), mint.toBuffer(), uint(nonce)], program);
  const [vault] = PublicKey.findProgramAddressSync([Buffer.from('vault'), lock.toBuffer()], program);
  return {lock, bump, vault};
}

export type Allocation = {owner: PublicKey, mint: PublicKey, nonce: bigint};

export async function pactLock(programId: PublicKey, connection = new Connection(RPC, 'confirmed')) {
  if (programId.equals(PLACEHOLDER)) throw Error('PactLock is not deployed at the placeholder');
  if (connection.rpcEndpoint !== RPC || await connection.getGenesisHash() !== GENESIS)
    throw Error('Official Solana devnet required');
  const [program, sentinel] = await connection.getMultipleAccountsInfo([programId,marker]);
  if (!program?.executable || !sentinel?.owner.equals(classic) || sentinel.data[44] !== 6)
    throw Error('Missing devnet marker or executable program');

  async function token(mint: PublicKey) {
    const info = await connection.getAccountInfo(mint);
    if (!info || !(info.owner.equals(classic) || info.owner.equals(extended)) ||
        info.data.length < 82 || info.data[45] !== 1 || info.data.readUInt32LE(46) !== 0)
      throw Error('Expected an initialized, non-freezable SPL mint');
    return info.owner;
  }

  function instruction(name: string, keys: ReturnType<typeof key>[], ...data: Buffer[]) {
    return new TransactionInstruction({programId, keys, data: Buffer.concat([tag('global:' + name),...data])});
  }

  return {
    // Read the account pair at one slot. Principal excludes unsolicited deposits.
    async inspect(input: Allocation) {
      const {owner,mint,nonce} = input;
      const {lock,bump,vault} = addresses(programId,owner,mint,nonce);
      const {context,value:[receipt,custody,issuance]} =
        await connection.getMultipleAccountsInfoAndContext([lock,vault,mint], 'confirmed');
      if (!receipt?.owner.equals(programId) || !custody || !issuance ||
          !(issuance.owner.equals(classic) || issuance.owner.equals(extended)) ||
          !custody.owner.equals(issuance.owner))
        throw Error('Missing or mismatched lock, vault, or mint');
      const d = receipt.data, v = custody.data, m = issuance.data;
      if (d.length !== 243 || !d.subarray(0,8).equals(tag('account:Lock')) ||
          !d.subarray(8,40).equals(owner.toBuffer()) || !d.subarray(40,72).equals(mint.toBuffer()) ||
          d.readBigUInt64LE(104) !== nonce || d[112] !== bump)
        throw Error('Invalid lock receipt');
      if (v.length < 165 || !v.subarray(0,32).equals(mint.toBuffer()) ||
          !v.subarray(32,64).equals(lock.toBuffer()) || v.readUInt32LE(72) !== 0 ||
          v[108] !== 1 || v.readUInt32LE(109) !== 0 || v.readUInt32LE(129) !== 0 ||
          m.length < 82 || m[45] !== 1 || m.readUInt32LE(46) !== 0)
        throw Error('Unexpected vault or mint controls');
      const amount = d.readBigUInt64LE(113), claimed = d.readBigUInt64LE(121);
      const balance = v.readBigUInt64LE(64);
      if (amount === 0n || claimed > amount || balance < amount - claimed)
        throw Error('Allocation not fully covered');
      let plan: Plan, offset: number;
      switch (d[129]) {
        case 0:
          plan = {kind:'vesting',start:d.readBigInt64LE(130),cliff:d.readBigInt64LE(138),end:d.readBigInt64LE(146)};
          offset = 154;
          break;
        case 1:
          plan = {kind:'timelock',release:d.readBigInt64LE(130)};
          offset = 138;
          break;
        case 2:
          plan = {kind:'bond',submitBy:d.readBigInt64LE(130),reviewBy:d.readBigInt64LE(138),
            verifier:new PublicKey(d.subarray(146,178)),statement:d.subarray(178,210)};
          offset = 210;
          break;
        default: throw Error('Unknown plan');
      }
      const beneficiary = new PublicKey(d.subarray(72,104));
      encode(plan,owner,beneficiary);
      const proof = d.subarray(offset,offset+32);
      const submitted = !proof.equals(Buffer.alloc(32)), approved = d[offset+32] === 1;
      if (d[offset+32] > 1 || (approved && !submitted) || (submitted && plan.kind !== 'bond'))
        throw Error('Inconsistent evidence');
      return {slot:context.slot,lock,vault,mint,owner,beneficiary,plan,amount,claimed,
        principal:amount-claimed,balance,surplus:balance-(amount-claimed),proof:submitted?proof:null,
        approved,mintAuthorityActive:m.readUInt32LE(0) !== 0};
    },

    async open(input: Allocation & {source: PublicKey, amount: bigint, beneficiary: PublicKey, plan: Plan}) {
      const {owner, mint, nonce, source, amount, beneficiary, plan} = input;
      signerAddress(owner);
      signerAddress(beneficiary);
      if (amount <= 0n) throw Error('Positive amount required');
      const {lock, vault} = addresses(programId, owner, mint, nonce);
      const tokenProgram = await token(mint);
      const ix = instruction('open', [
        key(owner,true,true),key(marker),key(mint),key(source,false,true),key(lock,false,true),
        key(vault,false,true),key(tokenProgram),key(SystemProgram.programId)
      ], uint(nonce), uint(amount), beneficiary.toBuffer(), encode(plan,owner,beneficiary));
      return {lock, vault, ix};
    },

    submitEvidence(lock: PublicKey, depositor: PublicKey, proof: Uint8Array) {
      return instruction('submit_evidence',[key(depositor,true),key(lock,false,true)],commitment(proof));
    },

    approve(lock: PublicKey, verifier: PublicKey, statement: Uint8Array, proof: Uint8Array) {
      return instruction('approve',[key(verifier,true),key(lock,false,true)],commitment(statement),commitment(proof));
    },

    async claim(input: Allocation & {receiver: PublicKey, destination: PublicKey}) {
      const {owner, mint, nonce, receiver, destination} = input;
      const {lock,vault} = addresses(programId,owner,mint,nonce);
      const tokenProgram = await token(mint);
      return instruction('claim', [key(receiver,true),key(lock,false,true),key(mint),key(vault,false,true),
        key(destination,false,true),key(tokenProgram)]);
    },
  };
}
