import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, bookSchema, validate, validHttps, digest, type Draft } from '../lib/book'
import { PACT } from '../lib/feeds'
import { vest } from '../lib/schedule'
import { readLocalWorkspace } from '../app/storage'
const draft: Draft = {
  id: 'd',
  at: 1,
  name: 'Trial',
  symbol: 'TST',
  uri: '',
  site: '',
  description: '',
  supply: '1000000000',
  decimals: '6',
  sale: '65',
  team: '10',
  treasury: '10',
  liquidity: '15',
  cap: '1',
  launch: '',
  wallet: '',
  treasuryWallet: '',
  lpWallet: '',
  bond: '0',
  terms: '',
  vesting: '',
  lock: '',
  controls: '',
  loan: '',
  fees: '',
  funding: '',
  classic: false,
}
test('local workspace falls back to the legacy key without overriding the new workspace', () => {
  const entries = new Map([['pactlaunch.workspace.v1', 'legacy']])
  const storage = { getItem: (key: string) => entries.get(key) ?? null }
  assert.equal(readLocalWorkspace(storage), 'legacy')
  entries.set('vouchforge.workspace.v1', 'current')
  assert.equal(readLocalWorkspace(storage), 'current')
})
test('invalid allocations or a cap above the sale are rejected', () => {
  assert.equal(validate(draft), '')
  for (const edit of [
    { cap: '66' },
    { team: '12' },
    { team: '-5', treasury: '25' },
    { sale: '65.123456' },
    { team: '1e1' },
  ])
    assert.ok(validate({ ...draft, ...edit }))
})
test('mint supply must be exact and fit u64', () => {
  assert.equal(validate({ ...draft, supply: '18446744073709.551615' }), '')
  for (const supply of ['18446744073709.551616', '5.1111111', '1e9', '0', '-230', '0.000000'])
    assert.ok(validate({ ...draft, supply }))
})
test('reject dangerous URLs, invalid wallets and unspecified bond release terms', () => {
  for (const site of ['data:text/html,x', 'javascript:alert(0)', 'https://user:pass@example.org'])
    assert.equal(validHttps(site), false)
  assert.ok(validate({ ...draft, wallet: 'invalid' }))
  assert.ok(validate({ ...draft, bond: '3' }))
  assert.equal(validate({ ...draft, bond: '0.5', terms: 'Review at deadline', wallet: PACT }), '')
})
test('workspace parser bounds custom values and removes unknown fields', () => {
  assert.deepEqual(bookSchema.parse({ ...initial, admin: true }), initial)
  assert.equal(bookSchema.safeParse({ ...initial, drafts: Array(21).fill(draft) }).success, false)
  assert.equal(bookSchema.safeParse({ ...initial, watches: [{ owner: 'invalid' }] }).success, false)
})
test('disclosure hash is stable for the same exact JSON and changes with edits', async () => {
  assert.equal(await digest(draft), await digest(JSON.parse(JSON.stringify(draft))))
  assert.notEqual(await digest(draft), await digest({ ...draft, loan: 'Test' }))
})
test('equal installments conserve token units until final release', () => {
  const schedule = {
    start: '2027-02-01T00:00:00Z',
    cliff: '2027-02-02T00:00:00Z',
    end: '2027-02-04T00:00:00Z',
    amount: '10',
    decimals: 0,
  }
  assert.equal(vest({ ...schedule, now: schedule.cliff }).vested, '0')
  assert.equal(vest({ ...schedule, now: '2027-02-03T00:00:00Z' }).remaining, '5')
  assert.equal(vest({ ...schedule, now: schedule.end }).nextUnlock, null)
  assert.throws(() => vest({ ...schedule, cliff: schedule.end }))
})
