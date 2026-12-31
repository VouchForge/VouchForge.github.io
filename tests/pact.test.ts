import test from 'node:test'
import assert from 'node:assert/strict'
import { pactRecord, currentFinding, matchHistory } from '../lib/pact'
import { VFORG, USDC, valid } from '../lib/feeds'
import { units } from '../devkit/schedule'

test('the VFORG evidence snapshot balances and contains no unapproved team attribution', () => {
  const r = pactRecord,
    b = r.balances
  assert.equal(r.mint, VFORG)
  assert.ok(Object.values(r.disclosures).every((field) => field === null))
  assert.equal(units(b.creator, 6) + units(b.curve, 6) + units(b.other, 6), units(b.totalSupply, 6))
  assert.equal(units(b.creator, 6) + units(r.transfer.amount, 6), units('16218672.979906', 6))
  assert.ok(valid(r.transfer.to))
  assert.equal(r.transfer.purpose, null)
})
test('earlier mint list is distinct, limited to public identifiers and explicitly partial', () => {
  const rows = matchHistory('')
  assert.equal(rows.length, 31)
  assert.equal(new Set(rows.map((r) => r.mint)).size, 31)
  assert.ok(rows.every((r) => valid(r.mint) && r.mint !== VFORG && Number.isFinite(Date.parse(r.at))))
  assert.equal(pactRecord.history.complete, false)
  assert.equal(matchHistory(rows[4].mint)[0].mint, rows[4].mint)
  assert.equal(matchHistory(VFORG).length, 0)
})
test('current findings stay separate from VFORG history and cannot transfer to another mint', () => {
  const report = {
    at: 100,
    v: { riskCount: 1, risksAvailable: true, rugged: false, creator: pactRecord.creator },
  }
  const b = { rug: report }
  assert.equal(currentFinding(USDC, b, false), null)
  assert.equal(currentFinding(VFORG, b, true), null)
  assert.equal(currentFinding(VFORG, { rug: { ...report, fallbackAt: 1 } }, false), null)
  assert.equal(currentFinding(VFORG, {}, false), null)
  assert.equal(currentFinding(VFORG, { rug: { at: 0, v: { risksAvailable: true } } }, false)?.rugged, null)
  assert.equal(currentFinding(VFORG, b, false)?.rugged, false)
  assert.equal(currentFinding(VFORG, b, false)?.count, 1)
  assert.equal(
    currentFinding(VFORG, { ...b, jup: { at: 100, v: { creator: USDC } } }, false)?.conflict,
    true,
  )
})
