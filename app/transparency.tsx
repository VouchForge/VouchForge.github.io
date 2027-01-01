import { useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  FileCheck2,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import { labels, urls, type Bundle } from '../lib/feeds'
import { download } from '../lib/book'
import { money, number, pct, type Report } from '../lib/report'

const repo = 'https://github.com/VouchForge/VouchForge.github.io'

function sourceState(source?: string) {
  if (!source || source === 'Unavailable' || source === 'Wrapped SOL uses native balances')
    return 'Unavailable'
  if (source.includes('Solana RPC') || source.includes('Solana accounts')) return 'On-chain source'
  if (source.includes('Solscan')) return 'Public historical record'
  return 'Provider-reported'
}

type Evidence = {
  label: string
  value: string
  status: string
  source?: string
  detail?: string
}

function EvidenceRow({
  label,
  value,
  status,
  source,
  detail,
}: Evidence) {
  return (
    <div className="tc-evidence-row">
      <div className="tc-evidence-main">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <span className={'tc-badge ' + (status === 'Unavailable' ? 'is-muted' : '')}>{status}</span>
      {source && <small>Source: {source}</small>}
      {detail && <p>{detail}</p>}
    </div>
  )
}

const platformDisclosures = [
  {
    title: 'Launch fees',
    detail: 'No verified fee schedule is published in this deployment.',
    icon: FileCheck2,
  },
  {
    title: 'Platform wallets',
    detail: 'No verified public platform wallet address is configured.',
    icon: Wallet,
  },
  {
    title: 'Treasury balance and activity',
    detail: 'Unavailable without a verified treasury address and an attributable on-chain ledger.',
    icon: ScanLine,
  },
  {
    title: 'Revenue and spending',
    detail: 'No public transaction ledger or historical accounting is configured.',
    icon: ArrowUpRight,
  },
  {
    title: 'Development funding',
    detail: 'No public development budget or allocation record is published.',
    icon: ShieldCheck,
  },
  {
    title: 'Platform or developer holdings',
    detail: 'No verifiable holdings disclosure is configured. This is not a claim that holdings are zero.',
    icon: TriangleAlert,
  },
  {
    title: 'Roadmap and feature voting',
    detail: 'No roadmap or binding community-voting process is published in this deployment.',
    icon: BookOpen,
  },
]

export function TransparencyCenter({ nav }: { nav: (view: string) => void }) {
  return (
    <section className="transparency-page">
      <header className="tc-hero">
        <div className="tc-eyebrow">
          <ShieldCheck size={15} />
          PUBLIC DISCLOSURES
        </div>
        <h2>Transparency, without invented numbers.</h2>
        <p>
          Review what VouchForge publishes, how token evidence is sourced, and what is not yet available.
          Missing financial data stays clearly marked instead of being estimated.
        </p>
        <div className="tc-status">
          <span />
          Platform financial disclosures are not yet published
        </div>
      </header>

      <section className="tc-section" aria-labelledby="tc-finances">
        <div className="tc-section-heading">
          <div>
            <span className="tc-kicker">PLATFORM FINANCES</span>
            <h3 id="tc-finances">No verified figures configured</h3>
          </div>
          <p>We will only show values backed by published records or verifiable on-chain activity.</p>
        </div>
        <div className="tc-finance-grid">
          {platformDisclosures.map(({ title, detail, icon: Icon }) => (
            <article className="tc-finance-card" key={title}>
              <div className="tc-card-icon">
                <Icon size={18} />
              </div>
              <h4>{title}</h4>
              <strong>Not published</strong>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="tc-section tc-methods" aria-labelledby="tc-methods">
        <div className="tc-section-heading">
          <div>
            <span className="tc-kicker">EVIDENCE STANDARD</span>
            <h3 id="tc-methods">Know what each label means</h3>
          </div>
        </div>
        <div className="tc-label-grid">
          <article>
            <span className="tc-badge">On-chain source</span>
            <p>Read from Solana RPC or reconciled Solana token accounts at a reported slot.</p>
          </article>
          <article>
            <span className="tc-badge">Provider-reported</span>
            <p>Supplied by an indexer or market provider; useful evidence, not an independent guarantee.</p>
          </article>
          <article>
            <span className="tc-badge is-muted">Unavailable</span>
            <p>Not returned, not covered, or not verifiable from the sources currently connected.</p>
          </article>
        </div>
        <p className="tc-disclaimer">
          Automated checks and wallet history do not prove a token is safe or identify a wallet owner in the
          real world. Review the underlying evidence before making a decision.
        </p>
      </section>

      <section className="tc-section tc-links" aria-labelledby="tc-public">
        <div className="tc-section-heading">
          <div>
            <span className="tc-kicker">PUBLIC RECORD</span>
            <h3 id="tc-public">Source and project records</h3>
          </div>
        </div>
        <div className="tc-link-grid">
          <a href={repo} target="_blank" rel="noreferrer">
            <BookOpen size={18} />
            <span>
              <strong>Source repository</strong>
              <small>Review the code and published changes</small>
            </span>
            <ExternalLink size={15} />
          </a>
          <a href={repo + '/issues'} target="_blank" rel="noreferrer">
            <FileCheck2 size={18} />
            <span>
              <strong>Bug reports and requests</strong>
              <small>Report problems and review public requests</small>
            </span>
            <ExternalLink size={15} />
          </a>
          <a href={repo + '/commits/main'} target="_blank" rel="noreferrer">
            <BookOpen size={18} />
            <span>
              <strong>Development history</strong>
              <small>Review changes published to the main branch</small>
            </span>
            <ExternalLink size={15} />
          </a>
          <a href={repo + '/blob/main/docs/DEVNET_EVIDENCE.md'} target="_blank" rel="noreferrer">
            <ScanLine size={18} />
            <span>
              <strong>Devnet test evidence</strong>
              <small>Test activity only; not platform treasury data</small>
            </span>
            <ExternalLink size={15} />
          </a>
          <a href={repo + '/blob/main/docs/RELEASE_CONTROLS.md'} target="_blank" rel="noreferrer">
            <ShieldCheck size={18} />
            <span>
              <strong>Release controls</strong>
              <small>Signing limits and pause procedure</small>
            </span>
            <ExternalLink size={15} />
          </a>
        </div>
      </section>

      <footer className="tc-footer">
        <span>Want to inspect a token?</span>
        <button className="tc-button" onClick={() => nav('Overview')}>
          Open token research <ArrowUpRight size={15} />
        </button>
      </footer>
    </section>
  )
}

export function evidenceBrief(r: Report, b: Bundle, archive: boolean) {
  const programSource = archive
    ? 'Solscan'
    : b.chain?.v?.program
      ? 'Solana RPC'
      : b.holders?.v?.rows?.length && !b.holders.fallbackAt && b.holders.v.program
        ? 'Solana accounts'
        : b.jup?.v?.program
          ? 'Jupiter'
          : b.rug?.v?.program
            ? 'RugCheck'
            : b.gecko?.v?.program
              ? 'GeckoTerminal'
              : 'Unavailable'
  const holderStatus = r.complete
    ? archive
      ? 'Historical public record'
      : 'Reconciled on-chain'
    : r.activitySample
      ? 'Unranked activity sample'
      : r.holders.length
        ? 'Partial coverage'
        : 'Unavailable'
  const holderDetail = r.complete
    ? 'Observed account balances reconcile against the recorded supply.'
    : r.activitySample
      ? 'Recent activity is not a ranked or complete holder list.'
      : 'A partial holder sample must not be treated as full supply coverage.'
  const fields: Evidence[] = [
    {
      label: 'Mint address',
      value: r.mint || 'Unavailable',
      status: r.invalid ? 'Unavailable' : 'User-supplied address',
      source: r.invalid ? 'No valid mint account confirmed' : 'Address supplied in search',
      detail: 'Confirm the mint account independently. An address does not prove creator or project identity.',
    },
    {
      label: 'Token program',
      value: r.program,
      status: r.program === 'Unknown' ? 'Unavailable' : sourceState(programSource),
      source: r.program === 'Unknown' ? 'Unavailable' : programSource,
    },
    {
      label: 'Token creation date',
      value: 'Unavailable',
      status: 'Unavailable',
      detail: 'A verified creation timestamp is not available from this report.',
    },
    {
      label: 'Supply',
      value: r.supply == null ? 'Unavailable' : number(r.supply, false),
      status: r.supply == null ? 'Unavailable' : sourceState(r.supplySource),
      source: r.supplySource,
    },
    {
      label: 'Creator wallet',
      value: r.creator || 'Unavailable',
      status: r.creator ? sourceState(r.creatorSource) : 'Unavailable',
      source: r.creatorSource,
      detail: 'A provider-attributed wallet is not proof of a real-world identity.',
    },
    {
      label: 'Liquidity',
      value: r.liquidity == null ? 'Unavailable' : money(r.liquidity),
      status: r.liquidity == null ? 'Unavailable' : sourceState(r.liquiditySource),
      source: r.liquiditySource,
      detail: 'Reported pool liquidity does not establish that liquidity is locked or withdrawable. Curve estimates can include virtual reserves.',
    },
    {
      label: 'Holder count',
      value: r.count == null ? 'Unavailable' : number(r.count, false),
      status: r.count == null ? 'Unavailable' : r.complete ? holderStatus : 'Provider-reported',
      source: r.complete ? r.holderSource : r.countSource,
      detail: r.complete
        ? 'Count excludes identified curve inventory. Observed account balances reconcile against the recorded supply.'
        : 'A provider count is not a verified count of people or a complete holder list.',
    },
    {
      label: r.outside != null ? 'Largest observed outside curve' : 'Largest observed owner',
      value: r.concentration == null ? 'Unavailable' : pct(r.concentration),
      status: r.concentration == null ? 'Unavailable' : holderStatus,
      source: r.holderSource,
      detail: (r.outside != null
        ? 'Share of supply outside identified Pump.fun curve inventory. '
        : 'Share of total supply. ') +
        holderDetail + ' Pool, exchange, and custody accounts may be included.',
    },
    {
      label: 'Creator activity',
      value: r.devMints == null ? 'Unavailable' : number(r.devMints, false) + ' reported mints',
      status: r.devMints == null ? 'Unavailable' : archive ? 'Historical public record' : 'Provider-reported',
      source: r.devMints == null ? undefined : archive ? 'Pump.fun launch listing' : 'Jupiter',
      detail: 'Wallet activity is not proof that the same person or team controlled every wallet.',
    },
    {
      label: 'Social accounts',
      value: 'Unavailable',
      status: 'Unavailable',
      detail: 'No verified project social-account links are supplied in this report.',
    },
  ]
  const authorities: Evidence[] = r.checks.filter((check) =>
    ['Mint authority', 'Freeze authority', 'Metadata changes', 'Transfer fee', 'Additional controls'].includes(
      check.label,
    ),
  ).map((check) => {
    const extension = ['Transfer fee', 'Additional controls'].includes(check.label)
    const source = extension
      ? archive ? 'Historical record' : b.chain?.v?.program ? 'Solana RPC' : 'Unavailable'
      : check.detail.includes(' reports ') ? check.detail.split(' reports ')[0] : 'Unavailable'
    return {
      label: check.label,
      value: check.value,
      status: check.value === 'Unknown' ? 'Unavailable' : archive ? 'Historical public record' : sourceState(source),
      source,
      detail: check.detail,
    }
  })
  return {
    schema: 'VouchForge/evidence-brief-v1',
    network: 'Solana mainnet',
    mode: archive ? 'Historical launch snapshot' : 'Provider report',
    mint: r.mint,
    explorer: urls(r.mint).chain,
    note: 'Not a safety guarantee. Data can be incomplete, cached, outdated or provider-reported.',
    ...(archive
      ? { snapshotThrough: '2026-12-30T23:26:39Z', snapshotSlot: 487976754 }
      : {
          mintSlot: r.slot ?? null,
          holderSlot: r.holderSlot ?? null,
          sources: Object.entries(labels).map(([key, name]) => {
            const part = b[key as keyof Bundle]
            return {
              name,
              status: !part ? 'Not yet requested' : part.fallbackAt ? 'Cached' : part.v?.invalid ? 'No mint' : part.v ? 'Received' : 'Unavailable',
              lastAttempt: part?.at ?? null,
              cachedFrom: part?.fallbackAt ?? null,
            }
          }),
        }),
    fields,
    authorities,
  }
}

export function evidenceReportUrl(pageUrl: string, mint: string) {
  const url = new URL(pageUrl)
  url.search = ''
  url.hash = ''
  url.searchParams.set('mint', mint)
  url.searchParams.set('report', 'transparency')
  return url.href
}

export function TokenTransparency({
  r,
  b,
  archive,
  nav,
  go,
}: {
  r: Report
  b: Bundle
  archive: boolean
  nav: (view: string) => void
  go: (tab: string) => void
}) {
  const brief = evidenceBrief(r, b, archive)
  const [copiedMint, setCopiedMint] = useState('')

  async function share() {
    const url = evidenceReportUrl(window.location.href, r.mint)
    try {
      await navigator.clipboard.writeText(url)
      setCopiedMint(r.mint)
    } catch {
      window.prompt('Copy the evidence report link', url)
    }
  }

  return (
    <section className="tc-token">
      <div className="tc-token-intro">
        <div>
          <span className="tc-kicker">TOKEN EVIDENCE</span>
          <h3>What is known about this mint</h3>
        </div>
        <span className="tc-badge">{archive ? 'Dated snapshot' : 'Current report'}</span>
      </div>
      <p className="tc-token-note">
        Values below retain their source and coverage. Unknown or provider-reported information is not
        presented as verified, and no automated check establishes safety.
      </p>
      {!archive && Object.values(b).some((part) => part?.fallbackAt) && (
        <p className="tc-disclaimer">Some source data is cached after a failed refresh. Review source times before relying on this report.</p>
      )}
      <div className="tc-token-grid">
        {brief.fields.map((field) => <EvidenceRow key={field.label} {...field} />)}
      </div>
      <div className="tc-authorities">
        <div className="tc-section-heading">
          <div>
            <span className="tc-kicker">TOKEN CONTROLS</span>
            <h3>Authority and extension evidence</h3>
          </div>
        </div>
        {brief.authorities.map((check) => <EvidenceRow key={check.label} {...check} />)}
      </div>
      <div className="tc-token-actions">
        <button className="tc-button" onClick={share} disabled={r.invalid}>
          {copiedMint === r.mint ? 'Evidence link copied' : 'Copy evidence link'} <ArrowUpRight size={15} />
        </button>
        <button className="tc-button" onClick={() => download(r.mint + '_evidence.json', {
          ...brief,
          exportedAt: new Date().toISOString(),
        })}>
          Download evidence brief <ArrowUpRight size={15} />
        </button>
        <button className="tc-button" onClick={() => go('Sources')}>
          Review all sources <ArrowUpRight size={15} />
        </button>
        <button className="tc-button" onClick={() => nav('PactScore')}>
          Review wallet history <ArrowUpRight size={15} />
        </button>
        <a href={urls(r.mint).chain} target="_blank" rel="noreferrer">
          Open public explorer <ExternalLink size={14} />
        </a>
      </div>
      <p className="tc-token-note">
        Shared links open the report for this mint, not a frozen copy. Data and availability can change;
        download the brief to keep a point-in-time record.
      </p>
    </section>
  )
}
