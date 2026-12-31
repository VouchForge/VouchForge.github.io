import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PublicKey} from '@solana/web3.js';
import {addresses,digest,pactLock,RPC,GENESIS,PLACEHOLDER} from '../client/index.ts';

const pk = i => new PublicKey(Buffer.alloc(32,i));
const classic = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const extended = new PublicKey('TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb');
const program = pk(12), verifier = pk(9), proof = digest(Buffer.from('proof'));
const mintData = Buffer.alloc(82);
mintData[44] = 6;
mintData[45] = 1;
const fixture = {
  rpcEndpoint: RPC,
  getGenesisHash: async () => GENESIS,
  getMultipleAccountsInfo: async () => [{executable:true}, {owner: classic, data: mintData}],
  getAccountInfo: async () => ({owner: classic, data: mintData}),
};
const allocation = {
  owner:pk(1), mint:pk(3), source: pk(7), nonce:7n,
  amount:(2n ** 64n) - 1n, beneficiary:pk(6),
  plan:{kind:'bond',submitBy:100n,reviewBy:200n,verifier,statement:Buffer.alloc(32,42)}
};

test('rejects unconfigured, wrong chain, absent marker and unexecutable program', async () => {
  await assert.rejects(pactLock(PLACEHOLDER,fixture), /placeholder/);
  await assert.rejects(pactLock(program,{...fixture, rpcEndpoint:'https://localhost'}), /devnet/);
  await assert.rejects(pactLock(program,{...fixture,getGenesisHash:async ()=>'wrong'}), /devnet/);
  await assert.rejects(pactLock(program,{...fixture,getMultipleAccountsInfo:async()=>[null,null]}), /marker/);
  await assert.rejects(pactLock(program,{...fixture,getMultipleAccountsInfo:async()=>[{executable:true},null]}), /marker/);
});

test('PDA seeds match the Rust fixture and bind the allocation', () => {
  const {owner,mint,nonce} = allocation;
  const {lock,bump,vault} = addresses(PLACEHOLDER,owner,mint,nonce);
  assert.equal(lock.toBase58(),'F9uqAvEDp3oP6zW8JXdns22edyZPKJ5ucZbkRpChG9ZR');
  assert.equal(bump,253);
  assert.equal(vault.toBase58(),'6hApGC8yYddj1k64a5bb2vJ44BButJdH2LwxrD5BxGnr');
  assert.ok(!lock.equals(addresses(PLACEHOLDER,owner,mint,nonce+1n).lock));
  assert.throws(()=>addresses(program,owner,mint,-1n));
});

test('open serializes the exact Anchor layout and requests only depositor signature',async () => {
  const api = await pactLock(program,fixture);
  const {ix,lock,vault} = await api.open(allocation);
  assert.deepEqual([...ix.data.subarray(0,8)],[228,220,155,71,199,189,60,45]);
  assert.equal(ix.data.readBigUInt64LE(8),7n);
  assert.equal(ix.data.readBigUInt64LE(16),allocation.amount);
  assert.deepEqual(ix.data.subarray(24,56),allocation.beneficiary.toBuffer());
  assert.equal(ix.data[56],2);
  assert.equal(ix.data.readBigInt64LE(57),100n);
  assert.equal(ix.data.readBigInt64LE(65),200n);
  assert.deepEqual(ix.data.subarray(73,105),verifier.toBuffer());
  assert.deepEqual(ix.data.subarray(105),allocation.plan.statement);
  assert.deepEqual(ix.keys.map(k=>k.isSigner),[true,false,false,false,false,false,false,false]);
  assert.deepEqual(ix.keys.map(k=>k.isWritable),[true,false,false,true,true,true,false,false]);
  assert.ok(ix.keys[4].pubkey.equals(lock) && ix.keys[5].pubkey.equals(vault));
  assert.ok(ix.keys[6].pubkey.equals(classic));
});

test('evidence, approval and claim bind the indexed allocation and signers',async () => {
  const api = await pactLock(program,fixture);
  const {lock,vault} = await api.open(allocation);
  const submit = api.submitEvidence(lock,allocation.owner,proof);
  assert.deepEqual([...submit.data.subarray(0,8)],[12,169,228,194,229,31,44,39]);
  assert.deepEqual(submit.data.subarray(8),proof);
  const approval = api.approve(lock,verifier,allocation.plan.statement,proof);
  assert.deepEqual([...approval.data.subarray(0,8)],[69,74,217,36,115,117,97,76]);
  assert.ok(approval.keys[0].isSigner && approval.keys[0].pubkey.equals(verifier));
  assert.deepEqual(approval.data.subarray(8),Buffer.concat([allocation.plan.statement,proof]));
  const claim = await api.claim({...allocation,receiver:allocation.beneficiary,destination:pk(8)});
  assert.deepEqual([...claim.data],[62,198,214,193,213,159,108,210]);
  assert.ok(claim.keys[0].isSigner && claim.keys[0].pubkey.equals(allocation.beneficiary));
  assert.ok(claim.keys[1].pubkey.equals(lock) && claim.keys[3].pubkey.equals(vault));
});

test('Token-2022 path and both timed plan variants',async () => {
  const api = await pactLock(program,{...fixture,getAccountInfo:async()=>({owner:extended,data:mintData})});
  const vest = await api.open({...allocation,plan:{kind:'vesting',start:5n,cliff:10n,end:100n}});
  assert.ok(vest.ix.keys[6].pubkey.equals(extended));
  assert.equal(vest.ix.data[56],0);
  assert.equal(vest.ix.data.readBigInt64LE(73),100n);
  const time = await api.open({...allocation,plan:{kind:'timelock',release:321n}});
  assert.equal(time.ix.data[56],1);
  assert.equal(time.ix.data.readBigInt64LE(57),321n);
});

test('reject invalid amounts, digests, overlapping parties and inverted deadlines',async () => {
  const api = await pactLock(program,fixture);
  for (const amount of [0n,2n**64n,1.5]) await assert.rejects(api.open({...allocation,amount}));
  for (const patch of [{verifier:allocation.owner},{reviewBy:100n},{statement:Buffer.alloc(32)}])
    await assert.rejects(api.open({...allocation,plan:{...allocation.plan,...patch}}));
  assert.throws(()=>api.submitEvidence(pk(1),pk(3),Buffer.alloc(31)));
  const frozen = Buffer.from(mintData);
  frozen[46] = 1;
  const blocked = await pactLock(program,{...fixture,getAccountInfo:async()=>({owner:classic,data:frozen})});
  await assert.rejects(blocked.open(allocation),/freezable/);
});

test('inspection distinguishes principal from donations and fails on custody mismatches', async () => {
  const {owner,mint,nonce,beneficiary} = allocation;
  const {lock,bump} = addresses(program,owner,mint,nonce);
  const receipt = Buffer.alloc(243), vault = Buffer.alloc(165);
  digest(Buffer.from('account:Lock')).copy(receipt,0,0,8);
  owner.toBuffer().copy(receipt,8);
  mint.toBuffer().copy(receipt,40);
  beneficiary.toBuffer().copy(receipt,72);
  receipt.writeBigUInt64LE(nonce,104);
  receipt[112] = bump;
  receipt.writeBigUInt64LE(100n,113);
  receipt.writeBigUInt64LE(35n,121);
  receipt[129] = 0;
  receipt.writeBigInt64LE(10n,130);
  receipt.writeBigInt64LE(20n,138);
  receipt.writeBigInt64LE(30n,146);
  mint.toBuffer().copy(vault,0);
  lock.toBuffer().copy(vault,32);
  vault.writeBigUInt64LE(71n,64);
  vault[108] = 1;
  const api = await pactLock(program,{...fixture,getMultipleAccountsInfoAndContext:async()=>({
    context:{slot:42},value:[{owner:program,data:receipt},{owner:classic,data:vault},{owner:classic,data:mintData}]
  })});
  const result = await api.inspect(allocation);
  assert.equal(result.slot,42);
  assert.equal(result.principal,65n);
  assert.equal(result.surplus,6n);
  assert.deepEqual(result.plan,{kind:'vesting',start:10n,cliff:20n,end:30n});
  vault[72] = 1;
  await assert.rejects(api.inspect(allocation),/controls/);
  vault[72] = 0;
  vault.writeBigUInt64LE(64n,64);
  await assert.rejects(api.inspect(allocation),/covered/);
});
