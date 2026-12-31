import { Buffer } from 'buffer';
import bs58 from 'bs58';
import {
  PublicKey, SystemProgram, Transaction, TransactionInstruction,
  type AccountInfo,
} from '@solana/web3.js';
import {
  AuthorityType, ExtensionType, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction, createInitializeMetadataPointerInstruction,
  createInitializeMint2Instruction, createMintToCheckedInstruction, createSetAuthorityInstruction,
  getAccountLen, getAssociatedTokenAddressSync, getExtensionTypes, getMintLen, unpackAccount, unpackMint,
} from '@solana/spl-token';
import { createInitializeInstruction, createUpdateAuthorityInstruction, pack } from '@solana/spl-token-metadata';
import { streamV2, verifyStream, type Stream } from './stream.js';
import { display, schedule, units, type Schedule } from './schedule.js';
export { vest, type Schedule } from './schedule.js';

export interface Launch {
  owner: string;
  name: string;
  symbol: string;
  supply: string;
  decimals: number;
  commitment: string;
  uri?: string;
  /** Classic SPL stores the name and symbol in the public memo only. */
  classic?: boolean;
}

export interface Memo { owner: string; mint: string; commitment: string }
export interface Vesting extends Schedule { owner: string; mint: string; recipient: string }
export interface Preview {
  readonly kind: 'launch' | 'memo' | 'vesting';
  readonly owner: string;
  readonly mint: string;
  readonly base64: string;
  readonly lastValidBlockHeight: number;
  readonly feeLamports: number;
  /** Known account rent paid directly by the launch instruction. */
  readonly rentLamports: number;
  /** Net SOL debit observed in simulation, including fees, rent and protocol costs. */
  readonly estimatedDebitLamports: number;
  /** Total token debit including Streamflow fees, set only for vesting. */
  readonly tokenDebit?: string;
  readonly stream?: string;
  readonly explorer: string;
}

const RPC = 'https://api.devnet.solana.com';
const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
const MEMO = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const explorer = (id: string, type = 'address') => `https://explorer.solana.com/${type}/${id}?cluster=devnet`;
const confirmed = { commitment: 'confirmed' };
const encoding = { encoding: 'base64' };
type RpcAccount = { owner: string; executable: boolean; lamports: number; data: [string, string] };
type Value<T> = { value: T };
let requestId = 0;
class RpcFailure extends Error {}

async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const id = ++requestId;
  const response = await fetch(RPC, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
    cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(15_000),
  }).catch(() => { throw Error('Solana devnet is unreachable. Retry in a moment.'); });
  if (!response.ok) throw Error(`Devnet RPC returned HTTP ${response.status}. Try again later.`);
  const data = await response.json();
  if (data.id !== id || data.jsonrpc !== '2.0') throw Error('Invalid devnet RPC response.');
  if (data.error) throw new RpcFailure(`Devnet rejected ${method} (${data.error.code}). Refresh the preview.`);
  if (!('result' in data)) throw Error('Missing devnet RPC result.');
  return data.result as T;
}

async function assertDevnet() {
  if (await rpc('getGenesisHash') !== GENESIS) throw Error('Wrong network. This flow accepts Solana devnet only.');
}

function natural(n: number): number {
  if (!Number.isSafeInteger(n) || n < 0) throw Error('Invalid or expired devnet quote. Refresh the preview.');
  return n;
}

function key(address: string, wallet = false) {
  try {
    const k = new PublicKey(address);
    if (k.toBase58() !== address || k.equals(PublicKey.default) || (wallet && !PublicKey.isOnCurve(k))) throw Error();
    return k;
  } catch {
    throw Error(wallet ? 'Use a valid Solana wallet address.' : 'Use a valid Solana mint address.');
  }
}

function label(value: string, max: number, field: string) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() ||
    /[\p{Cc}\p{Cf}\p{Cs}]/u.test(value) || Buffer.byteLength(value, 'utf8') > max)
    throw Error(`${field} must be 1–${max} UTF-8 bytes, without control characters or outer spaces.`);
  return value;
}

function account(raw: RpcAccount | null): AccountInfo<Buffer> {
  if (!raw || raw.executable || raw.data?.[1] !== 'base64') throw Error('Account missing or invalid on devnet.');
  return { ...raw, owner: new PublicKey(raw.owner), data: Buffer.from(raw.data[0], 'base64') };
}

async function mintInfo(mint: PublicKey) {
  const result = await rpc<Value<RpcAccount | null>>('getAccountInfo', [mint, { ...confirmed, ...encoding }]);
  const info = account(result.value);
  if (![TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID].some(k => k.equals(info.owner)))
    throw Error('This address is not a Solana token mint on devnet.');
  const token = unpackMint(mint, info, info.owner);
  if (!token.isInitialized) throw Error('This devnet mint is uninitialized.');
  return { ...token, program: info.owner };
}

function memo(owner: PublicKey, mint: PublicKey, statement: string, project?: string) {
  return new TransactionInstruction({
    programId: MEMO,
    keys: [{ pubkey: owner, isSigner: true, isWritable: false }],
    data: Buffer.from(JSON.stringify({ app: 'PactLaunch', cluster: 'devnet', mint: mint.toString(), project, statement })),
  });
}

type LockQuote = Stream & { decimals: number };
const previews = new WeakMap<Preview, { lock?: LockQuote }>();

/** Compare actual simulated owner debits against the quote before requesting a signature. */
async function simulate(owner: PublicKey, base64: string, lock?: LockQuote) {
  const addresses = [owner.toBase58()];
  if (lock) addresses.push(lock.ata.toBase58());
  const before = await rpc<Value<(RpcAccount | null)[]> & { context: { slot: number } }>(
    'getMultipleAccounts', [addresses, { ...confirmed, ...encoding }]);
  const payer = before.value[0];
  if (!payer || !payer.lamports) throw Error('Fund this wallet with test SOL on Solana devnet first.');
  if (payer.owner !== SystemProgram.programId.toBase58()) throw Error('Use a system wallet as the devnet payer.');
  const tokenBalance = (raw: RpcAccount | null) => {
    if (!lock) return 0n;
    if (!raw) throw Error('No associated token account for this wallet and devnet mint.');
    const info = unpackAccount(lock.ata, account(raw), lock.program);
    if (!info.owner.equals(owner) || info.isFrozen) throw Error('Associated token account unavailable or frozen.');
    return info.amount;
  };
  const balance = tokenBalance(before.value[1]);
  if (lock && balance < lock.terms.raw) throw Error('Insufficient devnet tokens in this wallet.');
  const { value } = await rpc<Value<{ err: unknown; accounts: (RpcAccount | null)[] }>>(
    'simulateTransaction', [base64, {
      ...confirmed, ...encoding, sigVerify: false, minContextSlot: natural(before.context.slot),
      accounts: { ...encoding, addresses: lock ? [...addresses, lock.stream, lock.escrow] : addresses },
    }]);
  if (value.err !== null) {
    const detail = JSON.stringify(value.err)?.slice(0, 140);
    throw Error(`Devnet simulation failed (${detail}). Check test balances, fees and program availability.`);
  }
  const after = value.accounts?.[0];
  if (!after) throw Error('Devnet did not return simulated balances.');
  const estimatedDebitLamports = natural(natural(payer.lamports) - natural(after.lamports));
  if (!lock) return { estimatedDebitLamports };
  const debit = balance - tokenBalance(value.accounts[1]);
  verifyStream(lock, account(value.accounts[2]));
  const escrow = unpackAccount(lock.escrow, account(value.accounts[3]), lock.program);
  if (debit < lock.terms.raw || escrow.amount < lock.terms.raw || !escrow.mint.equals(lock.mint))
    throw Error('Simulated escrow funding does not match the promised lock.');
  return { estimatedDebitLamports, tokenDebit: display(debit, lock.decimals) };
}

async function preview(kind: Preview['kind'], owner: PublicKey, mint: PublicKey, tx: Transaction, rentLamports = 0, lock?: LockQuote): Promise<Preview> {
  const { value } = await rpc<Value<{blockhash: string; lastValidBlockHeight: number}>>('getLatestBlockhash', [confirmed]);
  tx.feePayer = owner;
  tx.recentBlockhash = value.blockhash;
  if (tx.compileMessage().header.numRequiredSignatures !== 1) throw Error('Expected one wallet approval.');
  const message = tx.serializeMessage().toString('base64');
  if (tx.serializeMessage().length + 65 > 1232) throw Error('Transaction too large. Shorten the statement or URI.');
  const base64 = tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');
  const [fee, estimate] = await Promise.all([
    rpc<Value<number>>('getFeeForMessage', [message, confirmed]), simulate(owner, base64, lock),
  ]);
  const result: Preview = Object.freeze({
    kind, mint: mint.toBase58(), owner: owner.toBase58(), base64,
    lastValidBlockHeight: natural(value.lastValidBlockHeight), feeLamports: natural(fee.value), rentLamports,
    ...estimate, stream: lock?.stream.toBase58(), explorer: explorer((lock?.stream ?? mint).toBase58()),
  });
  previews.set(result, { lock });
  return result;
}

export async function buildLaunch(input: Launch): Promise<Preview> {
  const owner = key(input.owner, true);
  const name = label(input.name, 32, 'Name');
  const symbol = input.symbol;
  if (typeof symbol !== 'string' || !/^[A-Z0-9]{2,10}$/.test(symbol)) throw Error('Use 2–10 uppercase letters or digits for the ticker.');
  const { decimals } = input;
  const raw = units(input.supply, decimals);
  const statement = label(input.commitment, 160, 'Commitment');
  const uri = input.uri ?? '';
  const classic = input.classic === true;
  if (uri !== '') {
    if (classic) throw Error('Classic SPL mode does not support a metadata URI.');
    label(uri, 160, 'URI');
    const url = new URL(uri);
    if (url.protocol !== 'https:' || url.username || url.password) throw Error('Use a public HTTPS metadata URL.');
  }
  await assertDevnet();
  const program = classic ? TOKEN_PROGRAM_ID : TOKEN_2022_PROGRAM_ID;
  // The wallet is the only signer. This random account seed is public, never a signing key.
  const seed = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('hex');
  const mint = await PublicKey.createWithSeed(owner, seed, program);
  const ata = getAssociatedTokenAddressSync(mint, owner, false, program);
  const space = getMintLen(classic ? [] : [ExtensionType.MetadataPointer]);
  const extra = classic ? 0 : 4 + pack({ mint, updateAuthority: owner, name, symbol, uri, additionalMetadata: [] }).length;
  const rent = (size: number) => rpc<number>('getMinimumBalanceForRentExemption', [size, confirmed]).then(natural);
  const [lamports, ataRent] = await Promise.all([rent(space + extra), rent(getAccountLen(classic ? [] : [ExtensionType.ImmutableOwner]))]);
  const tx = new Transaction().add(SystemProgram.createAccountWithSeed({
    fromPubkey: owner, basePubkey: owner, seed, newAccountPubkey: mint, lamports, space, programId: program,
  }));
  if (!classic) tx.add(createInitializeMetadataPointerInstruction(mint, null, mint, program));
  tx.add(createInitializeMint2Instruction(mint, decimals, owner, null, program));
  if (!classic) tx.add(
    createInitializeInstruction({ programId: program, metadata: mint, mint, mintAuthority: owner, updateAuthority: owner, name, symbol, uri }),
    createUpdateAuthorityInstruction({ programId: program, metadata: mint, oldAuthority: owner, newAuthority: null }),
  );
  tx.add(
    createAssociatedTokenAccountIdempotentInstruction(owner, ata, owner, mint, program),
    createMintToCheckedInstruction(mint, ata, owner, raw, decimals, [], program),
    createSetAuthorityInstruction(mint, owner, AuthorityType.MintTokens, null, [], program),
    memo(owner, mint, statement, classic ? `${name} (${symbol})` : undefined),
  );
  return preview('launch', owner, mint, tx, lamports + ataRent);
}

/** A memo proves the wallet made a statement. It does not prove creator status. */
export async function buildMemo(input: Memo): Promise<Preview> {
  const owner = key(input.owner, true), mint = key(input.mint);
  const statement = label(input.commitment, 160, 'Commitment');
  await assertDevnet();
  await mintInfo(mint);
  return preview('memo', owner, mint, new Transaction().add(memo(owner, mint, statement)));
}

/** Streamflow V2 metadata PDA avoids a secondary signer. No revocation or transfer rights. */
export async function buildVesting(input: Vesting): Promise<Preview> {
  const owner = key(input.owner, true), recipient = key(input.recipient, true), mint = key(input.mint);
  const s = schedule(input);
  if (s.start < Math.floor(Date.now() / 1000) + 120) throw Error('Start vesting at least two minutes from now.');
  await assertDevnet();
  const token = await mintInfo(mint);
  if (token.decimals !== input.decimals) throw Error(`This mint uses ${token.decimals} decimals.`);
  if (token.freezeAuthority || token.mintAuthority) throw Error('Only fixed-supply devnet mints without freeze authority are supported.');
  if (getExtensionTypes(token.tlvData).some(e => ![ExtensionType.MetadataPointer, ExtensionType.TokenMetadata].includes(e)))
    throw Error('Unsupported token extensions. Only standard SPL and metadata-only Token-2022 mints are supported.');
  const stream = streamV2(owner, recipient, mint, token.program, s);
  return preview('vesting', owner, mint, new Transaction().add(stream.instruction), 0, { ...stream, decimals: token.decimals });
}

interface Phantom {
  isPhantom?: boolean;
  publicKey?: PublicKey;
  connect(): Promise<{ publicKey: PublicKey }>;
  signTransaction(transaction: Transaction): Promise<Transaction>;
}

function wallet(): Phantom {
  if (typeof window === 'undefined' || !navigator.userActivation?.isActive)
    throw Error('Use a wallet button in your browser to continue.');
  const provider = (window as Window & { phantom?: { solana?: Phantom } }).phantom?.solana;
  if (!provider?.isPhantom || !provider.signTransaction) throw Error('Open this page in a browser with the Phantom wallet extension and select devnet.');
  return provider;
}

/** Call directly from the Connect button. Does not request any transaction. */
export async function connectDevnet(): Promise<string> {
  const provider = wallet();
  const { publicKey } = await provider.connect();
  await assertDevnet();
  return key(publicKey.toBase58(), true).toBase58();
}

async function freshness(q: Preview, lock?: LockQuote) {
  await assertDevnet();
  const height = natural(await rpc<number>('getBlockHeight', [confirmed]));
  if (height + 4 >= q.lastValidBlockHeight || (lock && lock.terms.start < Math.floor(Date.now() / 1000) + 10))
    throw Error('This preview expired. Review a fresh quote before continuing.');
}

export interface Submission { signature: string; explorer: string; confirmed: boolean }

/** Accepts only an original, unspent preview, from a separate explicit approval click. */
export async function submitDevnet(q: Preview): Promise<Submission> {
  const state = previews.get(q);
  if (!state) throw Error('This preview is missing or already used. Build a fresh preview.');
  const provider = wallet();
  previews.delete(q);
  const sameWallet = () => {
    if (provider.publicKey?.toBase58() !== q.owner) throw Error('Connected wallet changed. Reconnect and rebuild the preview.');
  };
  sameWallet();
  await freshness(q, state.lock);
  const check = await simulate(key(q.owner, true), q.base64, state.lock);
  if (check.estimatedDebitLamports !== q.estimatedDebitLamports || check.tokenDebit !== q.tokenDebit)
    throw Error('The simulated cost changed. Review a fresh preview.');
  sameWallet();
  const unsigned = Transaction.from(Buffer.from(q.base64, 'base64'));
  const expected = unsigned.serializeMessage();
  const result = await provider.signTransaction(unsigned);
  sameWallet();
  const signed = Transaction.from(Buffer.from(result.serialize()));
  if (!expected.equals(signed.serializeMessage()) || !signed.signature || !signed.verifySignatures())
    throw Error('Wallet returned an unexpected transaction. No transaction was submitted.');
  await freshness(q, state.lock);
  const signature = bs58.encode(signed.signature);
  const pending = { signature, explorer: explorer(signature, 'tx'), confirmed: false };
  try {
    const returned = await rpc<string>('sendTransaction', [signed.serialize().toString('base64'), {
      ...encoding, skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 1,
    }]);
    if (returned !== signature) return pending;
  } catch (e) {
    // The request may have reached devnet. Never issue a new transaction automatically.
    if (e instanceof RpcFailure) throw e;
    return pending;
  }
  for (let i = 0; i < 12; i++) {
    await new Promise(resolve => setTimeout(resolve, 1200));
    const status = await rpc<Value<({err: unknown; confirmationStatus: string} | null)[]>>('getSignatureStatuses', [[signature]])
      .catch(() => null);
    if (!status) return pending;
    const record = status.value?.[0];
    if (record?.err) throw Error(`Devnet transaction failed. Check ${pending.explorer} before retrying.`);
    if (record && ['confirmed', 'finalized'].includes(record.confirmationStatus)) return { ...pending, confirmed: true };
  }
  return pending;
}
