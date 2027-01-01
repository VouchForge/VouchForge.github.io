import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PACT, USDC, program } from '../lib/feeds'
import { explain } from '../lib/report'
import { evidenceBrief, evidenceReportUrl, TokenTransparency, TransparencyCenter } from '../app/transparency'

test('platform disclosures state missing financial data instead of inventing values', () => {
  const html = renderToStaticMarkup(createElement(TransparencyCenter, { nav: () => {} }))
  assert.match(html, /Launch fees/)
  assert.match(html, /Platform wallets/)
  assert.match(html, /Treasury balance and activity/)
  assert.match(html, /Not published/)
  assert.match(html, /not a claim that holdings are zero/)
  assert.match(html, /Devnet test evidence/)
})

test('token transparency preserves unknown and provider-reported states', () => {
  const unavailable = renderToStaticMarkup(
    createElement(TokenTransparency, {
      r: explain(USDC, {}),
      b: {},
      archive: false,
      nav: () => {},
      go: () => {},
    }),
  )
  assert.match(unavailable, /Token creation date/)
  assert.match(unavailable, /Unavailable/)
  assert.match(unavailable, /no automated check establishes safety/)
  assert.match(unavailable, /Open public explorer/)
  assert.match(unavailable, /Copy evidence link/)
  assert.match(unavailable, /not a frozen copy/)

  const providerReported = renderToStaticMarkup(
    createElement(TokenTransparency, {
      r: explain(USDC, {
        rug: { v: { creator: '11111111111111111111111111111111' }, at: 1 },
      }),
      b: { rug: { v: { creator: '11111111111111111111111111111111' }, at: 1 } },
      archive: false,
      nav: () => {},
      go: () => {},
    }),
  )
  assert.match(providerReported, /Provider-reported/)
})

test('share links retain the deployment path and exclude unrelated query and fragment data', () => {
  const link = evidenceReportUrl('https://example.test/project/?view=studio&private=value#section', USDC)
  assert.equal(link, 'https://example.test/project/?mint=' + USDC + '&report=transparency')
})

test('evidence brief separates provider counts from partial on-chain holder coverage and cached data', () => {
  const b = {
    chain: { v: { program, supply: 100, mintOff: true }, at: 100 },
    jup: { v: { count: 40 }, at: 200 },
    holders: {
      v: { rows: [{ owner: USDC, amount: 10 }], supply: 100 },
      at: 300,
      fallbackAt: 250,
    },
  }
  const brief = evidenceBrief(explain(USDC, b), b, false)
  const count = brief.fields.find((field) => field.label === 'Holder count')
  assert.equal(count?.value, '40')
  assert.equal(count?.source, 'Jupiter')
  assert.equal(count?.status, 'Provider-reported')
  const largest = brief.fields.find((field) => field.label === 'Largest observed owner')
  assert.equal(largest?.status, 'Partial coverage')
  assert.equal(brief.authorities.find((field) => field.label === 'Mint authority')?.status, 'On-chain source')
  assert.deepEqual(brief.sources?.find((source) => source.name === 'Solana accounts'), {
    name: 'Solana accounts', status: 'Cached', lastAttempt: 300, cachedFrom: 250,
  })
  const html = renderToStaticMarkup(createElement(TokenTransparency, {
    r: explain(USDC, b), b, archive: false, nav: () => {}, go: () => {},
  }))
  assert.match(html, /Some source data is cached/)
  assert.match(html, /Download evidence brief/)
})

test('historical brief identifies its snapshot and does not include unrelated live sources', () => {
  const b = { jup: { v: { count: 42 }, at: 100 } }
  const brief = evidenceBrief(explain(PACT, b, true), b, true)
  assert.equal(brief.mode, 'Historical launch snapshot')
  assert.equal(brief.snapshotThrough, '2026-12-30T23:26:39Z')
  assert.equal(brief.snapshotSlot, 487976754)
  assert.equal(brief.sources, undefined)
})

test('cached holder program is not credited when the report uses a provider program', () => {
  const b = {
    holders: { v: { program, rows: [{ owner: USDC, amount: 10 }] }, at: 300, fallbackAt: 250 },
    jup: { v: { program }, at: 200 },
  }
  const field = evidenceBrief(explain(USDC, b), b, false).fields.find((item) => item.label === 'Token program')
  assert.equal(field?.source, 'Jupiter')
  assert.equal(field?.status, 'Provider-reported')
})
