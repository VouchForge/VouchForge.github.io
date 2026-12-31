import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { USDC } from '../lib/feeds'
import { explain } from '../lib/report'
import { TokenTransparency, TransparencyCenter } from '../app/transparency'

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
