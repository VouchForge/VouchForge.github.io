import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Page, { entryView } from '../app/page'
import { DevnetStreamEvidence, LaunchPreview, studioDraft } from '../app/studio'
import { initial } from '../lib/book'
import { PACT, USDC } from '../lib/feeds'

test('launchpad starts with a token draft and a clear devnet notice, without a scanner', () => {
  assert.equal(entryView('').view, 'Launchpad')
  assert.equal(entryView('?report=disclosures').view, 'Launchpad')
  const html = renderToStaticMarkup(createElement(Page))
  assert.match(html, /Launch your token/)
  assert.match(html, /Solana devnet/)
  assert.match(html, /Start a launch/)
  assert.match(html, /Token name/)
  assert.match(html, /Ticker/)
  assert.match(html, /Research/)
  assert.match(html, /Research a token/)
  assert.match(html, /Recent reports/)
  assert.match(html, /Live launch discovery/)
  assert.match(html, /No rankings or market figures are fabricated/)
  assert.match(html, /Transparency Center/)
  assert.match(html, /Evidence before hype/)
  assert.match(html, /Missing data and partial holder coverage/)
  assert.match(html, /No automated check can guarantee a token is safe/)
  assert.match(html, /Mainnet launches are not available yet/)
  assert.doesNotMatch(html, /PactLaunch|\$PACT/i)
  assert.doesNotMatch(
    html,
    /RugCheck|PactCheck|Creator history flagged|Solana mint address|Checking sources/i,
  )
})

test('a direct mint link takes precedence over the start page, and only PACT has disclosures', () => {
  assert.equal(entryView('?view=studio').view, 'Launch studio')
  assert.equal(entryView('?view=vesting').view, 'PactLock')
  assert.equal(entryView('?view=research').view, 'Overview')
  assert.equal(entryView('?view=transparency').view, 'Transparency Center')
  assert.equal(entryView('?view=other').view, 'Launchpad')
  assert.equal(entryView('?mint=invalid').invalid, 'invalid')
  assert.equal(entryView('?mint=' + PACT).view, 'Overview')
  const evidence = entryView('?mint=' + USDC + '&report=transparency')
  assert.equal(evidence.view, 'PactCheck')
  assert.equal(evidence.mint, USDC)
  assert.equal(evidence.transparency, true)
  assert.equal(entryView('?mint=invalid&report=transparency').view, 'Overview')
  const pact = entryView('?mint=' + PACT + '&report=disclosures')
  assert.equal(pact.view, 'PactCheck')
  assert.equal(pact.disclosures, true)
  const other = entryView('?view=studio&mint=' + USDC + '&report=disclosures')
  assert.equal(other.mint, USDC)
  assert.equal(other.view, 'Overview')
  assert.equal(other.disclosures, false)
})

test('starting from the homepage creates a new draft, while My drafts reopens the last save', () => {
  const old = { ...studioDraft(initial), id: 'saved', name: 'Old token', symbol: 'OLD', supply: '55' }
  const book = { ...initial, drafts: [old] }
  const fresh = studioDraft(book, { name: 'Test token', symbol: 'TEST' })
  assert.equal(fresh.id, '')
  assert.equal(fresh.name, 'Test token')
  assert.equal(fresh.symbol, 'TEST')
  assert.equal(fresh.supply, studioDraft(initial).supply)
  assert.deepEqual(studioDraft(book, { name: '', symbol: '' }), studioDraft(initial))
  assert.equal(studioDraft(book).id, 'saved')
  assert.equal(book.drafts[0].supply, '55')
  assert.equal(book.drafts[0].name, 'Old token')
})

test('launch preview distinguishes declared allocations from enforced token behavior', () => {
  const draft = { ...studioDraft(initial), name: 'Test token', symbol: 'TEST', supply: '123456789012345' }
  const html = renderToStaticMarkup(createElement(LaunchPreview, { draft }))
  assert.match(html, /Unpublished draft/)
  assert.match(html, /Test token.*TEST/)
  assert.match(html, /123456789012345/)
  assert.match(html, /65% declared/)
  assert.match(html, /not enforced by mint/)
  assert.match(html, /full supply goes to the signer/)
  assert.match(html, /No verified platform fee schedule/)
  assert.match(html, /costs are shown after a/)
})

test('devnet custody evidence distinguishes remaining principal from claimable tokens', () => {
  const info = {
    mint: USDC, recipient: USDC, sender: USDC, stream: PACT, decimals: 6,
    total: '100', withdrawn: '20', remaining: '80', available: '30', closed: false,
    first: '2027-01-02T00:00:00.000Z', end: '2028-01-02T00:00:00.000Z', slot: 123,
  }
  const html = renderToStaticMarkup(createElement(DevnetStreamEvidence, { info }))
  assert.match(html, /slot 123/)
  assert.match(html, /not.*evidence of a mainnet lock/s)
  assert.match(html, /Remaining principal includes tokens already available to claim/)
  assert.match(html, /Remaining principal.*80/s)
  assert.match(html, /Available to claim.*30/s)
  assert.match(html, new RegExp('address/' + PACT + '\\?cluster=devnet'))
})
