import { owners, trades } from './baseline'
import { VFORG, type Bundle } from './feeds'
import history from './pact-history.json'

export const pactRecord = {
  network: 'mainnet-beta',
  mint: VFORG,
  creator: owners.C,
  providerRetrieved: '2026-12-31T03:27:18Z',
  balances: {
    retrieved: '2026-12-31T03:27:48Z',
    slot: 488043639,
    totalSupply: '1000000000',
    decimals: 6,
    creator: '13718672.979906',
    curve: '976485306.023547',
    other: '9796020.996547',
  },
  launch: { slot: 487938857, signature: trades[0].tx, initialCredit: '3320631.052082' },
  transfer: {
    slot: 487998845,
    signature: '2Zu8DPp79XUjQ6JJ7nwyq1Dx7LF3X2H4f1A9rMYFHtUmKsoPmmY7wDjFTakuKtSvD8km2ucmxZazebZC29GGPs8q',
    from: owners.C,
    to: '9z332Pxs4xaz7CdE4sYPEHu9a9qrxcUTkbvMXVo1q1Q8',
    amount: '2500000',
    purpose: null,
  },
  history: { earlierMints: history, jupiterMintCount: 39, complete: false },
  providerSnapshot: {
    name: 'RugCheck',
    creatorHistoryFinding: true,
    mintRugged: false,
    reasonForFinding: null,
  },
  // No ownership, address or allocation can be inferred from transfers.
  disclosures: {
    treasuryVault: null,
    multisig: null,
    teamWallets: null,
    teamAllocation: null,
    fundedSchedules: null,
    ownerStatement: null,
  },
  sources: {
    token: 'https://solscan.io/token/' + VFORG,
    provider: 'https://api.rugcheck.xyz/v1/tokens/' + VFORG + '/report',
    balances: 'https://solscan.io/account/' + owners.C,
    jupiter: 'https://api.jup.ag/tokens/v2/search?query=' + VFORG,
  },
} as const

// The archive and current provider answer are deliberately separate. A missing
// boolean or cached report is never displayed as clearance.
export function currentFinding(mint: string, b: Bundle, archive: boolean) {
  const r = b.rug
  if (mint !== VFORG || archive || !r?.v || r.fallbackAt || r.error || !r.v.risksAvailable) return null
  const creator = r.v.creator
  return {
    retrievedAt: r.at,
    conflict: !!((creator && creator !== owners.C) || (b.jup?.v?.creator && b.jup.v.creator !== owners.C)),
    count: r.v.riskCount,
    rugged: typeof r.v.rugged === 'boolean' ? r.v.rugged : null,
  }
}

export function matchHistory(query: string) {
  const q = query.trim().toLowerCase()
  return history.filter(
    (item) => !q || [item.name, item.symbol, item.mint].some((v) => v.toLowerCase().includes(q)),
  )
}
