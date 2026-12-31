import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LiteSVM, FailedTransactionMetadata } from 'litesvm';
import { PublicKey, SystemProgram, Transaction } from '@solana/web3.js';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID, ExtensionType, TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID,
  getAssociatedTokenAddressSync, getExtensionData, getMetadataPointerState, unpackMint, unpackAccount,
} from '@solana/spl-token';
import { unpack } from '@solana/spl-token-metadata';
import { buildLaunch, buildMemo, buildVesting, vest, submitDevnet } from './devnet.mjs';

const protocol = process.argv.includes('--protocol') ? await import('./protocol.mjs') : null;
// Use a fixed date to keep the VM clock and calendar expectations reproducible.
Date.now = () => 1798758000000;
const GENESIS = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG';
const STREAM = 'HqDGZjaVRXJ9MGRQEw7qDc2rAr6iH1n1kAQdCZaCMfMZ';
const launch = {
  name: 'Pact Test', symbol: 'PACT', supply: '1000000000.000001', decimals: 6,
  commitment: 'Initial supply goes to one wallet. This is a devnet test.',
  owner: 'AN98TMzUAaBZMPfT4cb4B8n4gpD8xpKkRHTERJRS8KPK',
};
const owner = new PublicKey(launch.owner);
const plan = {
  amount: '10', decimals: 6, start: '2027-01-01T00:00:00Z',
  cliff: '2027-01-01T01:00:00Z', end: '2027-01-01T02:00:00Z',
};
const deserialize = p => Transaction.from(Buffer.from(p.base64, 'base64'));
const toRpc = a => a && ({ ...a, data: [Buffer.from(a.data).toString('base64'), 'base64'], owner: a.owner.toBase58() });

/** Isolated VM. Pre- and post-states are in memory, every RPC call intercepted. */
function fixture(options = {}) {
  const vm = new LiteSVM().withSigverify(false);
  protocol?.install(vm);
  vm.setAccount(owner, { lamports: options.balance ?? 1e10, owner: SystemProgram.programId, executable: false, data: Buffer.alloc(0) });
  const local = new Map(), calls = [];
  const read = k => local.get(k) ?? vm.getAccount(new PublicKey(k));
  globalThis.fetch = async (url, init) => {
    assert.equal(url, 'https://api.devnet.solana.com');
    const { method, params, id } = JSON.parse(init.body);
    calls.push(method);
    const ok = result => Response.json({ jsonrpc: '2.0', id, result });
    switch (method) {
      case 'getGenesisHash': return ok(options.genesis ?? GENESIS);
      case 'getMinimumBalanceForRentExemption': return ok(Number(vm.minimumBalanceForRentExemption(BigInt(params[0]))));
      case 'getLatestBlockhash': return ok({value: {blockhash: vm.latestBlockhash(), lastValidBlockHeight: 100}});
      case 'getAccountInfo': return ok({value: toRpc(read(params[0]))});
      case 'getMultipleAccounts': return ok({value: params[0].map(k => toRpc(read(k))), context: {slot: 0}});
      case 'getFeeForMessage': return ok({value: 5000});
      case 'simulateTransaction': {
        assert.equal(params[1].sigVerify, false);
        const tx = deserialize({base64: params[0]});
        assert.equal(tx.signature, null);
        assert.equal(tx.signatures.length, 1);
        assert.equal(tx.feePayer.toBase58(), launch.owner);
        const addresses = params[1].accounts.addresses;
        if (options.failure) return ok({value: {err: 'InsufficientFundsForRent'}});
        if (!protocol && tx.instructions[0].programId.toBase58() === STREAM) {
          // Streamflow is not bundled with LiteSVM. Only its serialized intent and fee accounting are tested.
          const accounts = addresses.map(k => toRpc(read(k)));
          const ix = tx.instructions[0];
          const d = Buffer.alloc(600);
          d.writeBigUInt64LE(BigInt(Date.parse(plan.end) / 1000), 33);
          for (const [i, offset] of [[0, 49],[2,113],[11,177],[4,209]]) ix.keys[i].pubkey.toBuffer().copy(d, offset);
          ix.data.copy(d, 409, 8, 62);
          if (options.changedTerms) d[457] = 1;
          accounts[2] = {owner:STREAM, lamports:1, executable:false, data:[d.toString('base64'),'base64']};
          const escrow = Buffer.from(accounts[1].data[0], 'base64');
          escrow.writeBigUInt64LE(10010000n, 64);
          accounts[3] = {...accounts[1], data:[escrow.toString('base64'),'base64']};
          accounts[0].lamports -= 93005000;
          const data = Buffer.from(accounts[1].data[0], 'base64');
          data.writeBigUInt64LE(data.readBigUInt64LE(64) - 10010000n, 64);
          accounts[1].data[0] = data.toString('base64');
          return ok({value: {err: null, accounts}});
        }
        const sim = vm.simulateTransaction(tx);
        if (sim instanceof FailedTransactionMetadata) {
          console.error(sim.meta().logs().join('\n'));
          throw Error(sim.toString());
        }
        for (const [pubkey, a] of sim.postAccounts()) {
          local.set(pubkey.toBase58(), { lamports: Number(a.lamports()), data: Buffer.from(a.data()),
            owner: new PublicKey(a.owner()), executable: a.executable() });
          vm.setAccount(pubkey, local.get(pubkey.toBase58()));
        }
        return ok({value: {err: null, accounts: addresses.map(k => toRpc(read(k)))}});
      }
      default: throw Error('Unexpected RPC call ' + method);
    }
  };
  return { calls, read };
}

for (const classic of [false, true]) {
  test('unsigned VM launch ' + (classic ? 'SPL' : 'Token-2022'), async () => {
    const { calls, read } = fixture();
    const p = await buildLaunch({...launch, classic, uri: classic ? '' : 'https://example.org/pact.json'});
    const program = classic ? TOKEN_PROGRAM_ID : TOKEN_2022_PROGRAM_ID;
    const mint = new PublicKey(p.mint), ata = getAssociatedTokenAddressSync(mint, owner, false, program);
    const state = unpackMint(mint, read(p.mint), program);
    assert.equal(state.supply, 1000000000000001n);
    assert.equal(state.decimals, 6);
    assert.equal(state.freezeAuthority, null);
    assert.equal(state.mintAuthority, null);
    if (!classic) {
      const metadata = unpack(getExtensionData(ExtensionType.TokenMetadata, state.tlvData));
      assert.equal(metadata.name, launch.name);
      assert.equal(metadata.symbol, launch.symbol);
      assert.equal(metadata.uri, 'https://example.org/pact.json');
      assert.equal(metadata.updateAuthority, undefined);
      assert.equal(getMetadataPointerState(state).authority, null);
      assert.equal(getMetadataPointerState(state).metadataAddress.toBase58(), p.mint);
    }
    const balance = unpackAccount(ata, read(ata.toBase58()), program);
    assert.equal(balance.amount, state.supply);
    assert.equal(balance.owner.toBase58(), launch.owner);
    assert.equal(p.estimatedDebitLamports, p.feeLamports + p.rentLamports);
    assert.equal(JSON.parse(deserialize(p).instructions.at(-1).data.toString()).statement, launch.commitment);
    assert.ok(Object.isFrozen(p));
    await assert.rejects(submitDevnet({...p}), /preview is missing/);
    await assert.rejects(submitDevnet(p), /wallet button/);
    const memo = await buildMemo({owner: launch.owner, mint: p.mint, commitment: 'A separate statement'});
    const ix = deserialize(memo).instructions[0];
    assert.equal(ix.keys[0].isSigner, true);
    assert.equal(ix.keys[0].pubkey.toBase58(), launch.owner);
    assert.equal(JSON.parse(ix.data.toString()).mint, p.mint);
    assert.equal(calls.includes('sendTransaction'), false);
  });

  test('Streamflow ' + (classic ? 'SPL' : 'Token-2022') + ' vesting instructions and simulated debits', async () => {
    fixture();
    const mint = (await buildLaunch({...launch, classic})).mint;
    const args = {...plan, mint, owner: launch.owner, recipient: 'GLa1Nq7tyf48Yq5iUSfQsg6jp4cmZvj957iLkj6mUWrG'};
    const p = await buildVesting(args);
    if (protocol) {
      assert.ok(Number(p.tokenDebit) >= 10);
      assert.ok(p.estimatedDebitLamports >= p.feeLamports);
    } else {
      assert.equal(p.tokenDebit, '10.01');
      assert.equal(p.estimatedDebitLamports, 93005000);
    }
    const [ix] = deserialize(p).instructions;
    assert.equal(ix.programId.toBase58(), STREAM);
    assert.equal(ix.keys[2].pubkey.toBase58(), args.recipient);
    assert.equal(ix.keys[3].pubkey.toBase58(), p.stream);
    assert.equal(ix.keys[16].pubkey.toBase58(), ASSOCIATED_TOKEN_PROGRAM_ID.toBase58());
    const nonce = ix.data.readUInt32LE(136);
    const nonceBytes = Buffer.alloc(4);
    nonceBytes.writeUInt32BE(nonce);
    const [expected] = PublicKey.findProgramAddressSync([Buffer.from('strm-met'), new PublicKey(mint).toBuffer(), owner.toBuffer(), nonceBytes], ix.programId);
    assert.equal(expected.toBase58(), p.stream, 'Serialized nonce and stream PDA must match');
    assert.equal(ix.data.readBigUInt64LE(16), 10000000n);
    assert.equal(ix.data.readBigUInt64LE(24), BigInt(vest(args).periodSeconds));
    assert.equal(ix.data.readBigUInt64LE(32), BigInt(10000000 / vest(args).installments));
    assert.equal(ix.data.readBigUInt64LE(40), BigInt(Date.parse(args.cliff) / 1000));
    assert.ok(ix.data.subarray(48, 62).every(x => x === 0));
    assert.equal(ix.data.readUInt16LE(134), 0);
    await assert.rejects(buildVesting({...args, decimals: 8}), /uses 6 decimals/);
    await assert.rejects(buildVesting({...args, amount: '1000000001'}), /Insufficient devnet tokens/);
  });
}

test('unexpected cancellation rights in simulated vesting stop the preview', async () => {
  fixture({changedTerms: true});
  const mint = (await buildLaunch(launch)).mint;
  await assert.rejects(buildVesting({...plan, mint, owner:launch.owner, recipient:launch.owner}), /vesting terms differ/);
});

test('fails closed on wrong genesis, failed simulation and missing funds', async () => {
  const {calls} = fixture({genesis: GENESIS.substring(0,32)});
  await assert.rejects(buildLaunch(launch), /Wrong network/);
  assert.deepEqual(calls, ['getGenesisHash']);
  fixture({failure: true});
  await assert.rejects(buildLaunch(launch), /simulation failed/);
  fixture({balance: 0});
  await assert.rejects(buildLaunch(launch), /test SOL/);
});

test('invalid mint, value, ticker, commitment, metadata and decimals rejected', async () => {
  const {calls} = fixture();
  for (const overrides of [
    {name: '🪙'.repeat(9)}, {symbol: '$PACT'}, {supply: '0'}, {supply: '1e9'}, {supply: '1.0000001'},
    {supply: '18446744073709.551616'}, {decimals: -1}, {decimals: 10}, {decimals: 2.5},
    {owner: 'bad'}, {commitment: '\u202Eabc'}, {commitment: 'x'.repeat(161)}, {uri: 'javascript:void(0)'},
    {uri: 'https://user:pass@example.org/meta.json'}, {uri: 'https://example.org', classic: true},
  ]) await assert.rejects(buildLaunch({...launch,...overrides}));
  assert.equal(calls.length, 0);
  await assert.rejects(buildMemo({...launch, mint: 'invalid'}), /valid Solana mint/);
  await assert.rejects(buildMemo({...launch, mint: launch.owner}), /not a Solana token mint/);
});

test('whole-unit vesting has exact end and no early or fractional release', () => {
  const calc = now => vest({...plan, now});
  assert.equal(calc(plan.cliff).vested, '0');
  assert.equal(calc('2027-01-01T01:30:00Z').vested, '5');
  assert.equal(calc(plan.end).remaining, '0');
  assert.equal(calc(plan.end).nextUnlock, null);
  assert.equal(vest({...plan, amount:'0.000001'}).installments, 1);
  assert.equal(vest({...plan, amount:'18446744073709.551615', now:plan.end}).vested, '18446744073709.551615');
  assert.throws(() => vest({...plan, end:plan.cliff}));
  assert.throws(() => vest({...plan, start:'2027-02-30T00:00:00Z'}));
});
