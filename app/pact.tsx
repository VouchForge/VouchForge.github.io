'use client'
import { useState } from 'react'
import { BookOpen, Clock3, FileDown, Search, ShieldCheck, ArrowUpRight } from 'lucide-react'
import { pactRecord as record, matchHistory, currentFinding } from '../lib/pact'
import { download } from '../lib/book'
import { PACT, type Bundle } from '../lib/feeds'
import { CopyButton, Link } from './report'
import { short } from '../lib/report'

export function PactDisclosures({
  mint,
  b,
  archive,
  go,
}: {
  mint: string
  b: Bundle
  archive: boolean
  go: (t: string) => void
}) {
  const [query, search] = useState('')
  if (mint !== PACT) return null
  const rows = matchHistory(query),
    snapshot = record.balances
  const current = currentFinding(mint, b, archive)
  return (
    <div className="caseFile">
      <article className="panel piece">
        <div className="piecehead">
          <BookOpen />
          <h3>Historical token disclosures</h3>
          <small>Case 01 · Solana mainnet</small>
        </div>
        <p>
          What the public record shows, which claims still need evidence and where to check the
          transactions. This case study has no effect on PactScore.
        </p>
        <div className="caseStats">
          <div>
            <small>Creator balance at snapshot</small>
            <strong>13,718,672.979906</strong>
            <small>Tokens · slot {snapshot.slot}</small>
          </div>
          <div>
            <small>Earlier mints identified</small>
            <strong>{record.history.earlierMints.length}</strong>
            <small>Partial history · Dec 22–29 UTC</small>
          </div>
          <div>
            <small>Team allocation</small>
            <strong>Undisclosed</strong>
            <small>Wallet ownership needs confirmation</small>
          </div>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => download('historical_disclosure_snapshot.json', record)}>
            <FileDown size={15} />
            Save evidence
          </button>
          <button className="textButton" onClick={() => go('Holders')}>
            Review holder data <ArrowUpRight size={15} />
          </button>
          <Link href={record.sources.token}>Mint on Solscan</Link>
        </div>
      </article>
      <div className="columns">
        <article className="panel piece">
          <div className="piecehead">
            <ShieldCheck />
            <h3>Provider findings</h3>
          </div>
          <p>
            On Dec 31, 2026 UTC, RugCheck flagged creator history and separately returned{' '}
            <code>rugged: false</code> for this mint. Neither field explains the earlier projects or
            establishes token safety.
          </p>
          {current?.conflict ? (
            <p className="warn">
              The creator in the current feed conflicts with the recorded address. Reconcile the sources
              before assigning ownership.
            </p>
          ) : current ? (
            <>
              <div className="fact">
                <span>Current RugCheck findings</span>
                <b>{current.count ?? 'Unknown'}</b>
              </div>
              <div className="fact">
                <span>Current mint marked rugged</span>
                <b>{current.rugged === true ? 'Yes' : current.rugged === false ? 'No' : 'Unknown'}</b>
              </div>
              <small>Report retrieved {new Date(current.retrievedAt).toLocaleString()}</small>
            </>
          ) : (
            <p className="fine">
              No current RugCheck result in this view. Only the dated snapshot is shown.
            </p>
          )}
          <div className="actions bottom">
            <button className="textButton" onClick={() => go('Checks')}>
              Full findings <ArrowUpRight size={15} />
            </button>
            <Link href={record.sources.provider}>RugCheck data</Link>
          </div>
        </article>
        <article className="panel piece">
          <div className="piecehead">
            <Clock3 />
            <h3>Treasury and vesting</h3>
          </div>
          <div className="fact">
            <span>Multisig vault</span>
            <b>Unconfirmed</b>
          </div>
          <div className="fact">
            <span>Team wallets</span>
            <b>Not declared</b>
          </div>
          <div className="fact">
            <span>Funded team vesting</span>
            <b>Unverified</b>
          </div>
          <p className="fine">
            A full disclosure needs the vault and signing threshold, team addresses and amounts, and funded
            stream IDs with beneficiaries and unlock dates. Testnet receipts do not lock mainnet tokens.
          </p>
          <p className="fine">No deposit address is published here.</p>
        </article>
      </div>
      <article className="panel piece">
        <div className="piecehead">
          <h3>Creator activity</h3>
          <small>Finalized transactions</small>
        </div>
        <div className="caseAddress">
          <span>Reported creator</span>
          <b className="mono">{record.creator}</b>
          <CopyButton value={record.creator} />
        </div>
        <div className="caseEvent">
          <span>Slot {record.launch.slot}</span>
          <span>The launch transaction credited 3,320,631.052082 tokens to the creator.</span>
          <Link href={'https://solscan.io/tx/' + record.launch.signature}>Launch</Link>
        </div>
        <div className="caseEvent">
          <span>Slot {record.transfer.slot}</span>
          <span>
            The creator transferred 2,500,000 tokens to{' '}
            <Link href={'https://solscan.io/account/' + record.transfer.to}>
              {short(record.transfer.to, 6)}
            </Link>
            . The recipient’s role and transfer purpose are unverified.
          </span>
          <Link href={'https://solscan.io/tx/' + record.transfer.signature}>Transfer</Link>
        </div>
        <div className="caseEvent">
          <span>Slot {snapshot.slot}</span>
          <span>
            The creator held 13,718,672.979906 tokens. The bonding curve held 976,485,306.023547 tokens.
          </span>
          <Link href={record.sources.balances}>Creator</Link>
        </div>
      </article>
      <article className="panel piece">
        <div className="piecehead">
          <h3>Earlier mints</h3>
          <small>
            {rows.length} of {record.history.earlierMints.length}
          </small>
        </div>
        <p className="fine">
          RugCheck identified 31 earlier mints on Dec 31, 2026 UTC. Jupiter reported 39 mints for this
          creator. Coverage and counting methods may differ. The list does not identify which mints
          triggered the warning. Token names are user supplied.
        </p>
        <label className="caseSearch">
          <Search size={16} />
          <input
            value={query}
            type="search"
            onChange={(e) => search(e.target.value)}
            aria-label="Filter prior mints"
            placeholder="Filter by name, ticker or mint"
            maxLength={90}
          />
        </label>
        <div className="caseList">
          {rows.map((x) => (
            <div className="caseRow" key={x.mint}>
              <span>{x.at?.slice(0, 10) ?? 'Undated'}</span>
              <strong dir="auto">{x.name || x.symbol || 'Untitled'}</strong>
              <div>
                <Link href={'https://solscan.io/token/' + x.mint}>{short(x.mint, 6)}</Link>{' '}
                <CopyButton value={x.mint} />
              </div>
            </div>
          ))}
          {!rows.length && <p>No matching mint in the snapshot.</p>}
        </div>
      </article>
    </div>
  )
}
