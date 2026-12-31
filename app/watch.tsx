'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowRight,
  Bell,
  BellPlus,
  CheckCheck,
  ClipboardCheck,
  History,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Wallet,
  WalletCards,
} from 'lucide-react'
import type { Book, SetBook } from '../lib/book'
import { walletEvidence, watchChange, type Launch, type WalletEvidence } from '../lib/evidence'
import { valid, type Bundle, type Data } from '../lib/feeds'
import { short, number, pct, type Report, type Check } from '../lib/report'
import { CheckItem, CopyButton, Link } from './report'

type Props = {
  r: Report
  b: Bundle
  archive: boolean
  book: Book
  setBook: SetBook
  openMint: (mint: string) => void
  nav: (s: string) => void
  notify: (s: string) => void
}
type WatchRow = Book['watches'][number]
type Target = Pick<WatchRow, 'owner' | 'mint'>
type Tracked = Pick<WatchRow, 'id' | 'owner' | 'mint'>
const same = (a: Target, b: Target) => a.owner === b.owner && a.mint === b.mint
const accountUrl = (owner: string) => 'https://solscan.io/account/' + owner
const time = (at: number) =>
  new Date(at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
const signed = (value: string) => (value.startsWith('-') ? value : '+' + value)
const tokenName = (r: Report) => (r.symbol ? '$' + r.symbol : short(r.mint))
const compact = (n: number) => (n && Math.abs(n) < 0.000001 ? String(n) : number(n, false))

async function readWallet({ owner, mint }: Target, brief = false): Promise<WalletEvidence> {
  let server: WalletEvidence | undefined
  if (!document.documentElement.dataset.portable) {
    try {
      const query = new URLSearchParams({ owner, mint, brief: brief ? '1' : '0' })
      const res = await fetch('/api/wallet?' + query, {
        cache: 'no-store',
        signal: AbortSignal.timeout(9100),
      })
      if (res.ok) {
        const body = (await res.json()) as WalletEvidence
        if (
          body &&
          same(body, { owner, mint }) &&
          Array.isArray(body.errors) &&
          Array.isArray(body.activity)
        ) {
          if (body.raw != null && !body.estimated) return body
          server = body
        }
      }
    } catch {
      /* The direct RPC reader can still work if the hosted route is unavailable. */
    }
  }
  const direct = await walletEvidence(owner, mint, {
    history: !brief,
    activity: !brief,
    timeoutMs: brief ? 4600 : 8500,
  })
  if (!server) return direct
  return {
    ...direct,
    ...(direct.raw == null && server.estimated
      ? {
          estimated: true,
          exact: server.exact,
          raw: server.raw,
          balance: server.balance,
          decimals: server.decimals,
          slot: null,
        }
      : {}),
    activity: direct.activity.length ? direct.activity : server.activity,
    sol: direct.sol ?? server.sol,
    launches: direct.launches.length ? direct.launches : server.launches,
    sources: [
      ...direct.sources,
      ...server.sources.filter((s) => !direct.sources.some((d) => d.url === s.url)),
    ],
    errors: direct.errors.filter(
      (e) =>
        !(e.startsWith('SOL balance') && server.sol != null) &&
        !(e.startsWith('Prior launches') && server.launches.length),
    ),
  }
}

// Apply each batch once, against the latest workspace. Removing a watch while a
// request is pending must never resurrect it or create an alert for it.
function record(book: Book, samples: Map<string, WalletEvidence>): Book {
  const alerts: Book['alerts'] = []
  let changed = false
  const watches = book.watches.map((w) => {
    const sample = samples.get(w.id)
    if (!sample) return w
    const { status, alert } = watchChange(w, sample)
    if (status === 'stale') return w
    if (status === 'unavailable') {
      if (sample.estimated && sample.balance != null) {
        // Never carry an estimate into a verified delta. A null slot starts a
        // fresh baseline on the next successful chain reading.
        changed = true
        return {
          ...w,
          at: sample.at,
          slot: null,
          raw: null,
          decimals: null,
          balance: sample.balance,
          sol: sample.sol,
        }
      }
      if (w.balance === null && w.sol === sample.sol) return w
      changed = true
      return { ...w, sol: sample.sol, balance: null } // retain last valid raw amount, decimals and slot
    }
    const { owner, mint, slot, decimals, at, raw, sol, balance } = sample
    if (alert) {
      const text = w.label.slice(0, 70) + ' · ' + signed(alert) + ' tokens since ' + time(w.at ?? at)
      alerts.push({ id: w.id.slice(0, 50) + '-' + slot, owner, mint, at, read: false, text })
    }
    if (w.at === at && w.slot === slot && w.raw === raw && w.balance === balance && w.sol === sol) return w
    changed = true
    return { ...w, slot, decimals: decimals ?? w.decimals ?? null, at, raw, sol, balance }
  })
  if (!changed) return book
  return { ...book, watches, alerts: [...alerts, ...book.alerts].sort((a, b) => b.at - a.at).slice(0, 100) }
}

const refreshEvent = 'pact-watch-refresh'
export function useMonitor(book: Book, setBook: SetBook, ready: boolean) {
  // Exclude balance samples from dependencies to avoid re-polling after every save.
  const roster = JSON.stringify(book.watches.map(({ id, owner, mint }) => ({ id, owner, mint })))
  useEffect(() => {
    if (!ready || roster === '[]') return
    const targets: Tracked[] = JSON.parse(roster)
    let stopped = false,
      checking = false
    async function poll() {
      if (stopped || checking || document.visibilityState !== 'visible') return
      checking = true
      try {
        const samples = new Map<string, WalletEvidence>()
        for (let i = 0; i < targets.length; i += 3) {
          if (stopped || document.visibilityState !== 'visible') break
          await Promise.all(
            targets.slice(i, i + 3).map(async (target) => {
              samples.set(target.id, await readWallet(target, true))
            }),
          )
        }
        if (!stopped && samples.size) setBook((current) => record(current, samples))
      } finally {
        checking = false
      }
    }
    const first = window.setTimeout(poll, 0)
    const timer = window.setInterval(poll, 60000)
    document.addEventListener('visibilitychange', poll)
    window.addEventListener(refreshEvent, poll)
    return () => {
      stopped = true
      window.clearTimeout(first)
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener(refreshEvent, poll)
    }
  }, [ready, roster, setBook])
}

function useWallet(owner: string | undefined, mint: string) {
  const [request, repeat] = useState(0)
  const [state, setState] = useState<{ value: WalletEvidence; request: number }>()
  useEffect(() => {
    if (!owner || !valid(owner) || !valid(mint)) return
    let active = true
    const start = window.setTimeout(() => {
      readWallet({ owner, mint }).then((value) => {
        if (active) setState({ value, request })
      })
    }, 0)
    return () => {
      active = false
      window.clearTimeout(start)
    }
  }, [owner, mint, request])
  const data = state?.value.owner === owner && state?.value.mint === mint ? state.value : undefined
  return {
    data,
    busy: !!owner && (!data || state?.request !== request),
    reload: () => repeat((i) => i + 1),
  }
}
function WalletLink({ owner }: { owner: string }) {
  return (
    <span className="inline mono" title={owner}>
      <Link href={accountUrl(owner)}>{short(owner)}</Link>
      <CopyButton value={owner} what="wallet address" />
    </span>
  )
}
function Detail({ target, openMint }: { target: Target; openMint: Props['openMint'] }) {
  const { owner, mint } = target
  const { data, busy, reload } = useWallet(owner, mint)
  const kinds = {
    transfer: 'Direct transfer',
    swap: 'Swap',
    movement: 'Balance change',
    other: 'Other activity',
    failed: 'Failed',
    unparsed: 'Unparsed',
  }
  const issues = data?.errors.filter((e) => !e.startsWith('Prior launches'))
  return (
    <article className="panel piece">
      <div className="piecehead">
        <Activity />
        <h3>Wallet activity</h3>
        <button className="textButton" disabled={busy} onClick={reload}>
          <RefreshCw size={14} />
          {busy ? 'Checking…' : 'Refresh'}
        </button>
      </div>
      <div className="pw-stats">
        <div>
          <span>Wallet</span>
          <WalletLink owner={owner} />
        </div>
        <div>
          <span>Token</span>
          <button className="textButton mono" onClick={() => openMint(mint)}>
            {short(mint)}
            <ArrowRight size={13} />
          </button>
        </div>
        <div>
          <span>Token balance</span>
          <b>{data?.exact ?? (busy ? '…' : 'Unknown')}</b>
        </div>
        <div>
          <span>SOL balance</span>
          <b>{data?.sol ?? (busy ? '…' : 'Unknown')}</b>
        </div>
      </div>
      {data?.estimated && (
        <p className="fine warn">
          RugCheck balance estimate. The reported holders account for the full supply, but Solana could not
          confirm the snapshot. Estimates cannot trigger alerts.
        </p>
      )}
      {data?.activity.length ? (
        <div className="table">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Activity</th>
                <th>Token change</th>
                <th>Other wallet</th>
                <th>Transaction</th>
              </tr>
            </thead>
            <tbody>
              {data.activity.map((e) => (
                <tr key={e.signature}>
                  <td>{e.at ? time(e.at) : 'Slot ' + e.slot}</td>
                  <td>{kinds[e.kind]}</td>
                  <td className={e.delta == null ? 'muted' : e.delta > 0 ? 'good' : 'warn'}>
                    {e.exact ? signed(e.exact) : '—'}
                  </td>
                  <td>{e.peer ? <WalletLink owner={e.peer} /> : '—'}</td>
                  <td className="mono">
                    <Link href={e.url}>{short(e.signature)}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">
          {busy
            ? 'Reading finalized transactions…'
            : issues?.length
              ? 'No usable transaction details returned.'
              : 'No recent transactions returned in this sample.'}
        </p>
      )}
      {issues?.length ? <p className="fine warn">{issues.join(' · ')}</p> : null}
      <p className="fine">
        Up to six transactions from this wallet and its largest token account. Changes are for the selected
        mint. Only matched direct transfers identify another wallet. A transfer alone cannot establish a
        sale or shared ownership.
      </p>
      {data && (
        <p className="fine">
          Checked {time(data.at)}
          {data.slot != null ? ' · Slot ' + data.slot : ''} ·{' '}
          <Link href={accountUrl(owner)}>Full history on Solscan</Link>
        </p>
      )}
    </article>
  )
}

type FormProps = Pick<Props, 'r' | 'book' | 'setBook' | 'notify'> & {
  editing?: WatchRow
  onSave: (target: Target) => void
  onCancel: () => void
}
function WatchForm({ r, book, setBook, notify, editing, onSave, onCancel }: FormProps) {
  const [custom, setCustom] = useState(!r.creator)
  const [address, setAddress] = useState('')
  const [label, setLabel] = useState(editing?.label ?? '')
  const [limit, setLimit] = useState(String(editing?.threshold ?? 0))
  const [error, setError] = useState('')
  const mint = editing?.mint ?? r.mint
  const owner = editing?.owner ?? (custom ? address.trim() : (r.creator ?? ''))
  const duplicate = book.watches.some((w) => w.id !== editing?.id && same(w, { mint, owner }))
  const suggested =
    (r.creator === owner ? 'Creator' : 'Wallet ' + short(owner)) +
    ' · ' +
    (r.mint === mint ? tokenName(r) : short(mint))
  function save(e: FormEvent) {
    e.preventDefault()
    const threshold = Number(limit)
    if (!valid(owner) || !valid(mint)) return setError('Enter a valid Solana public wallet address.')
    if (!editing && r.invalid) return setError('Scan a valid token mint first.')
    if (limit.trim() === '' || !Number.isFinite(threshold) || threshold < 0)
      return setError('Enter a nonnegative number of tokens.')
    if (duplicate) return setError('Already watching this pair. Use Edit to change its threshold.')
    if (!editing && book.watches.length >= 12) return setError('Remove a watch before adding another.')
    const row = {
      ...editing,
      id: editing?.id ?? crypto.randomUUID(),
      owner,
      mint,
      label: label.trim() || suggested,
      threshold,
    }
    setBook((b) => ({
      ...b,
      watches: editing
        ? b.watches.map((w) => (w.id === row.id ? row : w))
        : [row, ...b.watches].slice(0, 12),
    }))
    setLabel('')
    setLimit('0')
    setError('')
    onSave(row)
    notify(editing ? 'Watch updated' : 'Watch added · checking the first balance')
  }
  return (
    <article className="panel piece" id="pw-form">
      <div className="piecehead">
        <BellPlus />
        <h3>{editing ? 'Edit watch' : 'Watch a wallet'}</h3>
        <small>{short(mint)}</small>
      </div>
      <form onSubmit={save} className="pw-form">
        {editing ? (
          <WalletLink owner={owner} />
        ) : (
          <>
            <div className="segment">
              <button
                type="button"
                disabled={!r.creator}
                aria-pressed={!custom}
                onClick={() => {
                  setCustom(false)
                  setError('')
                }}
              >
                Creator
              </button>
              <button
                type="button"
                aria-pressed={custom}
                onClick={() => {
                  setCustom(true)
                  setError('')
                }}
              >
                Custom wallet
              </button>
            </div>
            {custom ? (
              <label className="field">
                <span>Public wallet address</span>
                <input
                  autoComplete="off"
                  spellCheck={false}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value)
                    setError('')
                  }}
                  placeholder="Paste a Solana wallet address"
                  required
                />
              </label>
            ) : (
              <div className="spread">
                <span>{tokenName(r)} creator</span>
                <WalletLink owner={owner} />
              </div>
            )}
          </>
        )}
        <div className="formGrid">
          <label className="field">
            <span>Watch name</span>
            <input
              value={label}
              maxLength={52}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={suggested}
            />
          </label>
          <label className="field">
            <span>Minimum change · tokens</span>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={limit}
              onChange={(e) => {
                setLimit(e.target.value)
                setError('')
              }}
            />
          </label>
        </div>
        <p className="fine">
          Get an in-app alert when the net balance rises or falls by at least this amount. Set 0 for any
          change. The first successful check sets a baseline.
        </p>
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
        <div className="inline">
          <button type="submit" className="btn primary">
            <Bell size={15} />
            {editing ? 'Save changes' : 'Add watch'}
          </button>
          {editing && (
            <button type="button" className="btn" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </article>
  )
}

function reveal(id: string) {
  requestAnimationFrame(() =>
    document.getElementById(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
  )
}

export function Watch({ r, archive, book, setBook, openMint, nav, notify }: Props) {
  const [selected, select] = useState<Target>()
  const [edit, setEdit] = useState('')
  const [remove, confirm] = useState('')
  const editing = book.watches.find((w) => w.id === edit)
  const current = selected ?? (r.creator ? { owner: r.creator, mint: r.mint } : book.watches[0])
  const unread = book.alerts.filter((a) => !a.read).length
  function inspect(target: Target) {
    select(target)
    reveal('pw-activity')
  }
  function forget(w: WatchRow) {
    if (remove !== w.id) return confirm(w.id)
    setBook((b) => ({ ...b, watches: b.watches.filter((x) => x.id !== w.id) }))
    if (selected && same(selected, w)) select(undefined)
    confirm('')
    notify('Watch removed')
  }
  return (
    <div className="stack pw-watch">
      {archive && (
        <p className="fine warn">
          Watches use current mainnet balances, even while the launch archive is open.
        </p>
      )}
      <div className="columns">
        <WatchForm
          key={editing?.id ?? r.mint}
          {...{ r, book, setBook, notify, editing }}
          onSave={(target) => {
            select(target)
            setEdit('')
          }}
          onCancel={() => setEdit('')}
        />
        <article className="panel piece">
          <div className="piecehead">
            <Bell />
            <h3>Alert log</h3>
            <small aria-live="polite">{unread} unread</small>
          </div>
          <div className="pw-alerts">
            {book.alerts.map((a) => (
              <button
                key={a.id}
                className={'pw-alert' + (a.read ? '' : ' unread')}
                onClick={() => {
                  setBook((b) => ({
                    ...b,
                    alerts: b.alerts.map((x) => (x.id === a.id ? { ...x, read: true } : x)),
                  }))
                  inspect(a)
                }}
              >
                <b>{a.text}</b>
                <span className="fine">
                  {time(a.at)} · Wallet {short(a.owner, 4)} · Mint {short(a.mint, 4)}
                </span>
              </button>
            ))}
            {!book.alerts.length && (
              <p className="empty">
                No alerts yet. Balance changes that meet your threshold will appear here.
              </p>
            )}
          </div>
          {!!unread && (
            <button
              className="textButton"
              onClick={() =>
                setBook((b) => ({ ...b, alerts: b.alerts.map((a) => ({ ...a, read: true })) }))
              }
            >
              <CheckCheck size={15} />
              Mark all read
            </button>
          )}
          <p className="fine">
            Checks run every 60 seconds while this tab is visible and when you return. Changes between
            checks can cancel out. The log keeps the latest 100 alerts.
          </p>
        </article>
      </div>
      <article className="panel piece">
        <div className="piecehead">
          <WalletCards />
          <h3>Watched wallets</h3>
          <small>{book.watches.length} / 12</small>
        </div>
        {book.watches.length ? (
          <>
            <div className="table">
              <table>
                <thead>
                  <tr>
                    <th>Watch</th>
                    <th>Mint</th>
                    <th>Tokens</th>
                    <th>SOL</th>
                    <th>Threshold</th>
                    <th>Last balance</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {book.watches.map((w) => (
                    <tr key={w.id} className={current && same(current, w) ? 'pw-current' : ''}>
                      <td>
                        <button className="pw-name" onClick={() => inspect(w)}>
                          <b>{w.label}</b>
                          <span className="fine mono">{short(w.owner)}</span>
                        </button>
                      </td>
                      <td>
                        <button className="textButton mono" onClick={() => openMint(w.mint)}>
                          {short(w.mint, 4)}
                          <ArrowRight size={13} />
                        </button>
                      </td>
                      <td>
                        {w.balance === null ? (
                          <span className="warn">Unavailable</span>
                        ) : w.balance === undefined ? (
                          'Checking…'
                        ) : w.slot === null ? (
                          <span className="warn">{compact(w.balance)} · estimate</span>
                        ) : (
                          compact(w.balance)
                        )}
                      </td>
                      <td>{w.sol ?? '—'}</td>
                      <td>{w.threshold ? String(w.threshold) : 'Any change'}</td>
                      <td>{w.at ? time(w.at) : 'Pending'}</td>
                      <td>
                        <div className="inline">
                          <button className="textButton" onClick={() => inspect(w)}>
                            Inspect
                          </button>
                          {remove === w.id ? (
                            <>
                              <button className="textButton bad" onClick={() => forget(w)}>
                                Remove
                              </button>
                              <button className="textButton" onClick={() => confirm('')}>
                                Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                className="icon tiny"
                                title="Edit watch"
                                aria-label={'Edit ' + w.label}
                                onClick={() => {
                                  setEdit(w.id)
                                  reveal('pw-form')
                                }}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                className="icon tiny"
                                title="Remove watch"
                                aria-label={'Remove ' + w.label}
                                onClick={() => forget(w)}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {book.watches.some((w) => w.slot === null && w.balance != null) && (
              <p className="fine warn">
                RugCheck estimates are excluded from alerts. Monitoring resumes after a verified baseline.
              </p>
            )}
            <button
              className="textButton"
              onClick={() => {
                window.dispatchEvent(new Event(refreshEvent))
                notify('Checking watched balances')
              }}
            >
              <RefreshCw size={14} />
              Check balances
            </button>
          </>
        ) : (
          <p className="empty">
            Add the creator or a public wallet to monitor its token balance. No wallet connection required.
          </p>
        )}
      </article>
      <div id="pw-activity">{current && <Detail target={current} openMint={openMint} />}</div>
      <button className="textButton" onClick={() => nav('PactScore')}>
        Review {tokenName(r)} creator history <ArrowRight size={15} />
      </button>
    </div>
  )
}

function limitCheck(label: string, value: number | null, threshold: number, details: string): Check {
  const observed = value != null && Number.isFinite(value) && value >= 0 && value <= 100
  return {
    label,
    value: observed ? pct(value) : 'Unknown',
    tone: !observed ? 'unknown' : value < threshold ? 'good' : 'warn',
    detail: 'Criterion · less than ' + threshold + '%. ' + details,
  }
}

function scorecard(r: Report, b: Bundle, archive: boolean, wallet?: WalletEvidence) {
  const rug = archive ? null : b.rug?.v,
    jup = archive ? null : b.jup?.v
  const conflict = !!(jup?.creator && rug?.creator && jup.creator !== rug.creator)
  const stale = !archive && !!(b.rug?.fallbackAt || b.holders?.fallbackAt)
  const controlsConflict =
    !archive &&
    ['mintOff', 'freezeOff'].some((field) => {
      const statuses = [b.chain?.v?.[field], jup?.[field], rug?.[field]]
      return statuses.includes(true) && statuses.includes(false)
    })
  const flagged = !!(
    r.risks.length ||
    jup?.sus ||
    rug?.rugged ||
    r.checks.some((c) => c.tone === 'bad' || c.tone === 'warn')
  )
  const walletShare = wallet?.balance != null && r.supply ? (100 * wallet.balance) / r.supply : null
  const estimate =
    wallet?.estimated || (!archive && wallet?.balance == null && r.holderSource === 'RugCheck')
  const share = conflict || estimate ? null : (walletShare ?? (r.complete || archive ? r.creatorPct : null))
  const known = !!(rug?.risksAvailable && rug.rugged === false && !b.rug?.fallbackAt)
  const warning = !!(r.risks.length || rug?.rugged)
  const criteria: Check[] = [
    ...['Mint authority', 'Freeze authority'].map(
      (label) =>
        r.checks.find((c) => c.label === label) ?? {
          label,
          value: 'Unknown',
          tone: 'unknown' as const,
          detail: 'No authority data returned.',
        },
    ),
    limitCheck(
      'Creator share',
      share,
      10,
      'Share of total supply held by the attributed wallet. A complete wallet balance or reconciled owner list is required.',
    ),
    limitCheck(
      r.outside != null ? 'Largest outside curve' : 'Largest owner',
      r.complete ? r.concentration : null,
      20,
      (r.outside != null
        ? 'Excludes the identified curve balance. '
        : 'Includes pools and custody accounts. ') + 'Requires a full reconciliation with mint supply.',
    ),
    {
      label: 'RugCheck findings',
      value: warning ? 'Flagged' : known ? 'None reported' : 'Unknown',
      tone: warning ? 'bad' : known ? 'good' : 'unknown',
      detail:
        'Requires a current report with an explicit unflagged status and an empty findings list. A missing report cannot satisfy this criterion.',
    },
  ]
  const passed = criteria.filter((x) => x.tone === 'good').length
  const unknown = criteria.filter((x) => x.tone === 'unknown').length
  const review = criteria.length - passed - unknown
  const incomplete =
    unknown ||
    !r.available ||
    r.invalid ||
    r.inconsistent ||
    !r.creator ||
    jup?.sus == null ||
    !b.chain?.v?.program ||
    r.checks.some((c) => c.tone === 'unknown')
  const reason = archive
    ? 'Launch archive'
    : conflict
      ? 'Creator mismatch'
      : controlsConflict
        ? 'Control mismatch'
        : flagged
          ? 'Flags to review'
          : stale
            ? 'Cached evidence'
            : incomplete
              ? 'Incomplete evidence'
              : ''
  return {
    criteria,
    passed,
    unknown,
    review,
    reason,
    conflict,
    controlsConflict,
    stale,
    walletShare,
    flagged,
  }
}

export function Score({ r, b, archive, openMint, nav }: Props) {
  const { data, busy, reload } = useWallet(archive ? undefined : r.creator, r.mint)
  const wallet = archive ? undefined : data
  const {
    criteria,
    passed,
    review,
    unknown,
    reason,
    conflict,
    controlsConflict,
    stale,
    walletShare,
    flagged,
  } = scorecard(r, b, archive, wallet)
  const rug = archive ? undefined : b.rug?.v
  const launches: Launch[] = rug?.launches?.length ? rug.launches : (wallet?.launches ?? [])
  const rugUrl = 'https://rugcheck.xyz/tokens/' + r.mint
  const historyError = wallet?.errors.find((e) => e.startsWith('Prior launches'))
  const rowBalance = wallet?.exact ?? (r.dev ? number(r.dev.amount, false) : 'Unknown')
  return (
    <div className="stack">
      <div className="columns">
        <article className="panel piece">
          <div className="piecehead">
            <ClipboardCheck />
            <h3>PactScore</h3>
            <small>{archive ? 'Launch record' : 'Five checks'}</small>
          </div>
          <div className="pw-rating">
            <strong className={reason ? (flagged ? 'warn' : '') : 'good'}>
              {reason ? 'Unrated' : passed + ' / 5'}
            </strong>
            {reason && <span className="flag warn">{reason}</span>}
          </div>
          <div className="pw-meter" aria-hidden="true">
            {criteria.map((rule) => (
              <i key={rule.label} className={rule.tone} />
            ))}
          </div>
          <p className="fine">
            {passed} met · {review} to review · {unknown} unknown
          </p>
          {criteria.map((rule) => (
            <CheckItem key={rule.label} rule={rule} />
          ))}
          <p className="fine">
            Each criterion counts once. Open a row for its threshold. Missing evidence, conflicting sources
            and flagged controls or provider reports withhold the rating. These checks cannot establish
            intent or predict losses.
          </p>
        </article>
        <article className="panel piece">
          <div className="piecehead">
            <Wallet />
            <h3>Reported creator</h3>
            <small>{r.creatorSource}</small>
          </div>
          {r.creator ? (
            <>
              <div className="fact">
                <span>Wallet</span>
                <WalletLink owner={r.creator} />
              </div>
              <div className="fact">
                <span>Creator mints reported</span>
                <b>{conflict ? 'Unknown' : (r.devMints ?? 'Unknown')}</b>
              </div>
              <div className="fact">
                <span>{tokenName(r)} balance</span>
                <b>{rowBalance}</b>
              </div>
              <div className="fact">
                <span>Share of supply</span>
                <b>{pct(walletShare ?? r.creatorPct)}</b>
              </div>
              {r.outside != null && (
                <div className="fact">
                  <span>Outside curve · report</span>
                  <b>{pct(r.dev?.relative)}</b>
                </div>
              )}
              {!archive && (
                <div className="fact">
                  <span>Wallet SOL</span>
                  <b>{wallet?.sol ?? (busy ? 'Checking…' : 'Unknown')}</b>
                </div>
              )}
              {conflict && (
                <p className="fine warn">
                  Jupiter names a different creator, <WalletLink owner={b.jup!.v!.creator} />. Verify
                  attribution before drawing conclusions.
                </p>
              )}
              {archive ? (
                <p className="fine">
                  The first 19 launch swaps include eight creator purchases. The mint count comes from the
                  launch-day listing. Live balances and subsequent history are excluded.
                </p>
              ) : (
                <>
                  <p className="fine">
                    {wallet?.estimated
                      ? 'RugCheck balance estimate · ' + time(wallet.at) + '. Excluded from scoring.'
                      : wallet?.exact != null
                        ? 'Finalized token balance · ' + time(wallet.at)
                        : r.dev && r.holderSource === 'RugCheck'
                          ? 'RugCheck balance estimate. Excluded from scoring.'
                          : r.dev
                            ? 'Balance from the reported holder sample.'
                            : 'No complete wallet balance yet.'}{' '}
                    Mint count comes from Jupiter. A creator address can differ from the current fee
                    recipient.
                  </p>
                  {wallet?.errors
                    .filter((e) => /^(SOL|Token) balance/.test(e))
                    .map((e) => (
                      <p key={e} className="fine warn">
                        {e}
                      </p>
                    ))}
                  <div className="spread">
                    <button className="textButton" onClick={() => nav('PactWatch')}>
                      <BellPlus size={15} />
                      Watch creator
                    </button>
                    <button className="textButton" disabled={busy} onClick={reload}>
                      <RefreshCw size={14} />
                      {busy ? 'Checking…' : 'Refresh wallet'}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <p className="empty">
              No provider identified a creator for this mint. Wallet history and creator holdings remain
              unknown.
            </p>
          )}
        </article>
      </div>
      {archive ? (
        <article className="panel piece">
          <div className="piecehead">
            <History />
            <h3>Launch archive</h3>
          </div>
          <p className="fine">
            The archive contains no contemporaneous RugCheck findings or list of earlier mints. Return to
            the live report to inspect current provider warnings and other tokens.
          </p>
        </article>
      ) : (
        <>
          <article className="panel piece">
            <div className="piecehead">
              <ShieldAlert />
              <h3>Provider findings</h3>
              <small>
                <Link href={rugUrl}>RugCheck</Link>
              </small>
            </div>
            {stale && (
              <p className="fine warn">
                A provider refresh failed. Cached evidence is shown and the rating is withheld.
              </p>
            )}
            {controlsConflict && (
              <p className="fine warn">
                Providers disagree on mint or freeze authority. Check the current mint record before relying
                on the displayed controls.
              </p>
            )}
            {b.jup?.v?.sus == null && <p className="fine">Jupiter’s suspicious-token status is unknown.</p>}
            {b.jup?.v?.sus && <p className="warn">Jupiter marked this mint as suspicious.</p>}
            {rug?.rugged && <p className="bad">RugCheck marked this mint as rugged.</p>}
            {r.risks.map((x: Data, i: number) => (
              <CheckItem
                key={i}
                rule={{
                  label: x.name || 'RugCheck finding',
                  value: x.level || 'Review',
                  tone: x.level === 'danger' ? 'bad' : 'warn',
                  detail: x.detail || 'See the original RugCheck report.',
                }}
              />
            ))}
            {!r.risks.length && (
              <p className="fine">
                {rug?.risksAvailable
                  ? 'RugCheck returned no individual findings.'
                  : 'RugCheck findings unavailable. No clear result can be inferred.'}
              </p>
            )}
            {r.checks
              .filter(
                (c) =>
                  !['Mint authority', 'Freeze authority', 'Provider warning'].includes(c.label) &&
                  ['warn', 'bad', 'unknown'].includes(c.tone),
              )
              .map((c) => (
                <CheckItem key={c.label} rule={c} />
              ))}
            <p className="fine">
              RugCheck and Jupiter supply third-party signals. A warning about an address or another token
              does not establish misconduct by a particular person.
            </p>
          </article>
          <article className="panel piece">
            <div className="piecehead">
              <History />
              <h3>Other creator mints</h3>
              <small>RugCheck</small>
            </div>
            {launches.length ? (
              <>
                <div className="table pw-launches">
                  <table>
                    <thead>
                      <tr>
                        <th>Token</th>
                        <th>Mint</th>
                        <th>Date reported</th>
                        <th>Report</th>
                      </tr>
                    </thead>
                    <tbody>
                      {launches.map((x) => (
                        <tr key={x.mint}>
                          <td>
                            {x.name || x.symbol || 'Unnamed token'}
                            {x.name && x.symbol ? ' · ' + x.symbol : ''}
                          </td>
                          <td className="mono">
                            <Link href={x.url}>{short(x.mint)}</Link>
                          </td>
                          <td>{x.at ? new Date(x.at).toLocaleDateString() : 'Unknown'}</td>
                          <td>
                            <button className="textButton" onClick={() => openMint(x.mint)}>
                              Scan <ArrowRight size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="fine">
                  Up to 40 other mints attributed to this wallet, excluding the current token. Provider
                  coverage and dates can differ. Review each mint separately.
                </p>
              </>
            ) : (
              <p className="empty">
                {!r.creator
                  ? 'Creator attribution unavailable.'
                  : busy
                    ? 'Checking creator history…'
                    : historyError || 'No other mints were returned. The list may be incomplete.'}
              </p>
            )}
          </article>
        </>
      )}
    </div>
  )
}
