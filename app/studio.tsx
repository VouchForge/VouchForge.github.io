'use client'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  FileDown,
  FilePlus2,
  KeyRound,
  LockKeyhole,
  Wallet,
  Plus,
  CalendarClock,
  Download,
  FileCheck2,
  History,
  ClipboardList,
  Settings2,
} from 'lucide-react'
import {
  type Book,
  type SetBook,
  type Draft,
  type Commitment,
  digest,
  download,
  validate,
  validHttps,
} from '../lib/book'
import { valid } from '../lib/feeds'
import { short, number, type Report } from '../lib/report'
import { CopyButton, Link } from './report'
import type { Preview } from '../lib/devnet.mjs'
import { vest } from '../lib/schedule'
type Kit = typeof import('../lib/devnet.mjs')
type Props = {
  r: Report
  book: Book
  setBook: SetBook
  notify: (s: string) => void
  nav: (s: string) => void
}
type FieldProps = {
  title: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  kind?: string
  max?: number
  wide?: boolean
}
function Field({ title, value, onChange, placeholder, kind, max = 500, wide }: FieldProps) {
  const props = {
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
    placeholder,
    maxLength: max,
  }
  return (
    <label className={'field ' + (wide ? 'wide' : '')}>
      <span>{title}</span>
      {kind === 'area' ? (
        <textarea {...props} rows={3} />
      ) : (
        <input type={kind || 'text'} {...props} autoComplete="off" spellCheck={false} />
      )}
    </label>
  )
}
const empty: Draft = {
  id: '',
  at: 0,
  name: '',
  symbol: '',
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
const getError = (e: unknown) =>
  e instanceof Error ? e.message : 'Operation failed. Check your connection and try again.'
const explorer = (tx: string) => 'https://explorer.solana.com/tx/' + tx + '?cluster=devnet'
function Receipts({ book }: { book: Book }) {
  if (!book.receipts.length) return null
  return (
    <article className="panel piece">
      <div className="piecehead">
        <History />
        <h3>Devnet activity</h3>
      </div>
      {book.receipts.map((x) => (
        <div className="record" key={x.signature}>
          <div>
            <b>
              {x.kind} · {short(x.mint)}
            </b>
            <p className="fine">
              {new Date(x.at).toLocaleString()} ·{' '}
              {x.confirmed ? 'Confirmed at submission' : 'Confirmation unknown'}
            </p>
            <div className="inline mono">
              {short(x.digest)}
              <CopyButton value={x.digest} what="record hash" />
            </div>
          </div>
          <Link href={explorer(x.signature)}>Transaction</Link>
        </div>
      ))}
    </article>
  )
}
function Devnet({
  book,
  setBook,
  notify,
  label,
  build,
  summary,
  record,
  ownerCheck,
  disabled,
}: {
  book: Book
  setBook: SetBook
  notify: Props['notify']
  label: string
  build: (kit: Kit, owner: string, hash: string) => Promise<Preview>
  summary: string
  record: object
  ownerCheck?: string
  disabled?: string
}) {
  const [owner, setOwner] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [kit, setKit] = useState<Kit>(),
    [review, setReview] = useState<{ preview: Preview; hash: string; key: string }>()
  const key = JSON.stringify(record)
  useEffect(() => {
    let alive = true
    const url = new URL('./devnet.mjs', document.baseURI).href
    import(/* @vite-ignore */ url)
      .then((m) => {
        if (alive) setKit(m as Kit)
      })
      .catch(() => {
        if (alive) setError('Could not load the devnet module. Refresh to retry.')
      })
    return () => {
      alive = false
    }
  }, [])
  const p = review?.key === key ? review.preview : undefined
  async function run(mode: 'connect' | 'preview' | 'sign') {
    if (!kit || busy) return
    try {
      setError('')
      setBusy(true)
      setReview(undefined)
      if (mode === 'connect') setOwner(await kit.connectDevnet())
      if (mode === 'preview') {
        if (disabled) throw Error(disabled)
        if (ownerCheck && ownerCheck !== owner)
          throw Error('The connected wallet must match the declared signer.')
        const hash = await digest(record),
          preview = await build(kit, owner, hash)
        setReview({ preview, hash, key })
      }
      if (mode === 'sign' && p && review) {
        const res = await kit.submitDevnet(p)
        const receipt = {
          at: Date.now(),
          kind: p.kind,
          mint: p.mint,
          owner,
          digest: review.hash,
          signature: res.signature,
          confirmed: res.confirmed,
          stream: p.stream || '',
        }
        setBook((b) => ({ ...b, receipts: [receipt, ...b.receipts].slice(0, 50) }))
        notify(res.confirmed ? 'Confirmed on devnet' : 'Submitted · check the explorer before retrying')
      }
    } catch (e) {
      setError(getError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <article className="panel piece devnet">
        <div className="piecehead">
          <Wallet />
          <h3>{label}</h3>
          <span className="flag info">Devnet only</span>
        </div>
        <p>{summary}</p>
        <p className="fine">
          Use Phantom with a separate test wallet and test SOL. Transactions are public. Never enter a seed
          phrase here.
        </p>
        {owner && (
          <div className="fact">
            <span>Signer</span>
            <b className="mono">
              {short(owner, 7)} <CopyButton value={owner} />
            </b>
          </div>
        )}
        {disabled && <p className="fine warn">{disabled}</p>}
        {p && review && (
          <div className="confirm">
            <b>Check before signing</b>
            <div className="fact">
              <span>Mint</span>
              <b className="mono">
                {short(p.mint, 7)} <CopyButton value={p.mint} />
              </b>
            </div>
            {p.stream && (
              <div className="fact">
                <span>Stream</span>
                <b className="mono">
                  {short(p.stream, 7)} <CopyButton value={p.stream} />
                </b>
              </div>
            )}
            <details className="recordJson">
              <summary>Exact inputs and signer</summary>
              <pre>
                {JSON.stringify({ signer: owner, mint: p.mint, stream: p.stream, record }, null, 2)}
              </pre>
            </details>
            <div className="fact">
              <span>Estimated total debit</span>
              <b>{p.estimatedDebitLamports / 1e9} test SOL</b>
            </div>
            <div className="fact">
              <span>Network fee included</span>
              <b>{p.feeLamports / 1e9} SOL</b>
            </div>
            {p.tokenDebit && (
              <div className="fact">
                <span>Tokens including fees</span>
                <b>{p.tokenDebit}</b>
              </div>
            )}
            <p className="fine">
              Valid through block height {p.lastValidBlockHeight}. Keep the record and its SHA-256 digest
              for comparison.
            </p>
            <button
              className="textButton"
              onClick={() => download('PactLaunch_record.json', { record, sha256: review.hash })}
            >
              <Download size={15} />
              Save exact record
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="bad">
            {error}
          </p>
        )}
        <div className="actions">
          {!owner ? (
            <button className="btn" disabled={!kit || busy} onClick={() => run('connect')}>
              <Wallet size={16} />
              Connect Phantom
            </button>
          ) : (
            <>
              {p ? (
                <button className="btn primary" disabled={busy || !!disabled} onClick={() => run('sign')}>
                  <KeyRound size={16} />
                  Sign and submit on devnet
                </button>
              ) : (
                <button
                  className="btn primary"
                  disabled={!kit || busy || !!disabled}
                  onClick={() => run('preview')}
                >
                  Simulate transaction <ArrowRight size={16} />
                </button>
              )}
              <button
                className="btn"
                disabled={busy}
                onClick={() => {
                  setReview(undefined)
                  setOwner('')
                  setError('')
                }}
              >
                Clear signer
              </button>
            </>
          )}
          {busy && <span role="status">Working…</span>}
        </div>
      </article>
      <Receipts book={book} />
    </>
  )
}
export function Studio(props: Props) {
  const { book, setBook, notify, nav } = props
  const [d, setDraft] = useState<Draft>(() => book.drafts[0] || { ...empty, wallet: book.profile.wallet }),
    [step, setStep] = useState(0),
    [err, setErr] = useState('')
  const fields = (
    k: keyof Draft,
    title: string,
    placeholder = '',
    kind = 'text',
    wide = false,
    max = 500,
  ) => (
    <Field
      key={k}
      {...{ title, placeholder, kind, wide, max }}
      value={String(d[k])}
      onChange={(v) => {
        setErr('')
        setDraft({ ...d, [k]: k === 'symbol' ? v.toUpperCase() : v })
      }}
    />
  )
  const allocations = [
    ['sale', 'Public sale'],
    ['team', 'Team'],
    ['treasury', 'Treasury'],
    ['liquidity', 'Liquidity'],
  ] as const
  const total = allocations.reduce((a, [k]) => a + Number(d[k]), 0),
    issue = validate(d)
  function save() {
    if (!d.name.trim()) return setErr('Name your draft to save it.')
    if (!d.id && book.drafts.length >= 20) return setErr('The workspace holds up to 20 drafts.')
    const x = { ...d, id: d.id || crypto.randomUUID(), at: Date.now() }
    setDraft(x)
    setBook((b) => ({ ...b, drafts: [x, ...b.drafts.filter((y) => y.id !== x.id)] }))
    setErr('')
    notify('Draft added to workspace')
  }
  const current = book.drafts.find((x) => x.id === d.id),
    dirty = JSON.stringify(d) !== JSON.stringify(current)
  const record = {
    schema: 'PactLaunch/disclosure-v1',
    network: 'devnet',
    status: 'Declared terms only',
    disclosure: d,
  }
  function change(x: Draft) {
    if (dirty && d.name && !confirm('Discard the unsaved edits?')) return
    setDraft(x)
    setStep(0)
    setErr('')
  }
  return (
    <>
      <div className="spread toolbar">
        <select
          aria-label="Saved drafts"
          value={d.id}
          onChange={(e) =>
            change(
              book.drafts.find((x) => x.id === e.target.value) || { ...empty, wallet: book.profile.wallet },
            )
          }
        >
          <option value="">Unsaved draft</option>
          {book.drafts.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · {new Date(x.at).toLocaleDateString()}
            </option>
          ))}
        </select>
        <div className="actions">
          <button className="btn" onClick={() => change({ ...empty, wallet: book.profile.wallet })}>
            <FilePlus2 size={15} />
            New draft
          </button>
          <button className="btn primary" disabled={!dirty} onClick={save}>
            {dirty ? 'Save draft' : 'Saved'}
          </button>
        </div>
      </div>
      {err && <p className="notice warn">{err}</p>}
      <div className="studioGrid">
        <div className="stack">
          <article className="panel piece">
            <div className="steps">
              {['Token', 'Allocation', 'Disclosures', 'Review'].map((s, i) => (
                <button key={s} aria-pressed={step === i} onClick={() => setStep(i)}>
                  {i + 1}. {s}
                </button>
              ))}
            </div>
            {step === 0 && (
              <div className="formGrid">
                {fields('name', 'Project name', 'Token name', 'text', false, 32)}
                {fields('symbol', 'Ticker', 'Without $', 'text', false, 10)}
                {fields('supply', 'Total supply')}
                {fields('decimals', 'Decimals', '0–9')}
                {fields('description', 'Project purpose', 'What are you building?', 'area', true)}
                {fields('site', 'Project website', 'https://', 'text', true)}
                <label className="field wide">
                  <span>Mint program</span>
                  <select
                    value={d.classic ? 'classic' : 'new'}
                    onChange={(e) => setDraft({ ...d, classic: e.target.value === 'classic', uri: '' })}
                  >
                    <option value="new">Token-2022 · immutable metadata</option>
                    <option value="classic">Classic SPL · name and ticker in memo only</option>
                  </select>
                </label>
                {!d.classic && fields('uri', 'Metadata JSON URL (optional)', 'https://', 'text', true, 180)}
              </div>
            )}
            {step === 1 && (
              <>
                <div className="formGrid">
                  {allocations.map(([k, v]) => fields(k, v + ' %'))}
                  {fields('cap', 'Initial per-address cap %')}
                  {fields('launch', 'Intended launch (UTC)', '', 'datetime-local')}
                  {fields('vesting', 'Team vesting', 'Cliff, schedule and recipient', 'area', true)}
                  {fields(
                    'lock',
                    'Liquidity terms',
                    'Pool, custodian, duration and unlock conditions',
                    'area',
                    true,
                  )}
                </div>
                <p className="fine">
                  The allocation, dates and cap describe a plan. Mint creation delivers the entire supply to
                  the signer. Vesting needs a separate transaction.
                </p>
              </>
            )}
            {step === 2 && (
              <div className="formGrid">
                {fields('wallet', 'Creator wallet', 'Public address', 'text', true)}
                {fields('treasuryWallet', 'Treasury wallet', 'Public address', 'text', true)}
                {fields('lpWallet', 'Liquidity wallet', 'Public address', 'text', true)}
                {fields('bond', 'Proposed bond in test SOL')}
                {fields('fees', 'Fee recipients and rates')}
                {fields(
                  'terms',
                  'Bond release and dispute process',
                  'Who verifies performance and how can decisions be challenged?',
                  'area',
                  true,
                )}
                {fields('funding', 'Use of proceeds', 'Budget and milestones', 'area', true)}
                {fields(
                  'loan',
                  'Debts and outside financing',
                  'Amount, collateral, repayment and related parties',
                  'area',
                  true,
                )}
                {fields(
                  'controls',
                  'Admin and treasury controls',
                  'Signers, permissions and governance',
                  'area',
                  true,
                )}
              </div>
            )}
            {step === 3 && (
              <>
                <h2>{d.name || 'Untitled project'}</h2>
                <p className="fine">{d.description || 'Purpose not disclosed'}</p>
                {Object.entries({
                  Creator: d.wallet,
                  Treasury: d.treasuryWallet,
                  'LP wallet': d.lpWallet,
                  Launch: d.launch,
                  Vesting: d.vesting,
                  Liquidity: d.lock,
                  'Per-address cap': d.cap + '%',
                  Fees: d.fees,
                  Bond: d.bond + ' test SOL',
                  Terms: d.terms,
                  Funding: d.funding,
                  Debt: d.loan,
                  Administration: d.controls,
                }).map(([k, v]) => (
                  <div className="fact" key={k}>
                    <span>{k}</span>
                    <b>{v || 'Undisclosed'}</b>
                  </div>
                ))}
                {issue && (
                  <p role="alert" className="bad">
                    {issue}
                  </p>
                )}
                <p className="fine">
                  Disclosure files are unsigned until their exact record hash is included in a confirmed
                  transaction. External website and metadata content may change.
                </p>
                <button
                  className="btn"
                  disabled={!!issue}
                  onClick={async () =>
                    download('PactLaunch_' + d.symbol + '.json', { record, sha256: await digest(record) })
                  }
                >
                  <FileDown size={15} />
                  Export disclosure
                </button>
              </>
            )}
            <div className="spread bottom">
              <button className="textButton" disabled={!step} onClick={() => setStep(step - 1)}>
                Back
              </button>
              {step < 3 && (
                <button className="btn primary" onClick={() => setStep(step + 1)}>
                  Continue <ArrowRight size={16} />
                </button>
              )}
            </div>
          </article>
          {step === 3 && (
            <Devnet
              {...props}
              ownerCheck={d.wallet}
              record={record}
              label="Create test mint"
              summary={
                'Issue ' +
                d.supply +
                ' ' +
                d.symbol +
                ' to the signer with no remaining mint or freeze authority. The memo records the disclosure digest. Allocations, caps and bonds are unenforced.'
              }
              disabled={
                issue ||
                (!d.wallet
                  ? 'Enter a creator wallet in Disclosures.'
                  : dirty
                    ? 'Save this revision before simulation.'
                    : '')
              }
              build={(kit, owner, hash) =>
                kit.buildLaunch({
                  owner,
                  name: d.name,
                  symbol: d.symbol,
                  supply: d.supply,
                  decimals: +d.decimals,
                  classic: d.classic,
                  uri: d.uri,
                  commitment: 'PactLaunch v1 ' + hash,
                })
              }
            />
          )}
        </div>
        <aside className="stack">
          <article className="panel piece">
            <div className="piecehead">
              <ClipboardList />
              <h3>Supply plan</h3>
            </div>
            <h2>
              {number(Number(d.supply))} {d.symbol}
            </h2>
            <p className="fine">Declared allocations · Unverified</p>
            <div className="allocation">
              {allocations.map(([k]) => (
                <i key={k} style={{ width: Math.max(0, +d[k]) + '%' }} />
              ))}
            </div>
            {allocations.map(([k, v]) => (
              <div className="fact" key={k}>
                <span>{v}</span>
                <b>{d[k]}%</b>
              </div>
            ))}
            <div className="fact">
              <span>Allocated</span>
              <b className={Math.abs(total - 100) < 0.00001 ? 'good' : 'bad'}>{number(total)}%</b>
            </div>
          </article>
          <article className="panel piece">
            <h3>After minting</h3>
            <p className="fine">
              Record the devnet transaction and test vesting before any public release. No sale or
              fundraising is enabled.
            </p>
            <button className="textButton" onClick={() => nav('PactLock')}>
              Plan a lock <ArrowRight size={15} />
            </button>
          </article>
        </aside>
      </div>
    </>
  )
}
const utc = (s: string) => new Date(s + ':00Z').toISOString()
export function Locks(props: Props) {
  const { book } = props
  const [input, set] = useState({
      mint: book.receipts.find((x) => x.kind === 'launch')?.mint || '',
      recipient: '',
      amount: '',
      decimals: '6',
      start: '',
      cliff: '',
      end: '',
    }),
    [asOf, when] = useState('')
  const field = (k: keyof typeof input, title: string, kind = 'text', wide = false) => (
    <Field {...{ title, kind, wide }} value={input[k]} onChange={(v) => set({ ...input, [k]: v })} />
  )
  let err = '',
    plan,
    calc: ReturnType<typeof vest> | undefined
  try {
    if (!input.start || !input.cliff || !input.end)
      throw Error('Enter an amount and three UTC dates to calculate the release schedule.')
    if (!/^[0-9]$/.test(input.decimals)) throw Error('Use 0–9 decimals.')
    plan = {
      amount: input.amount,
      decimals: +input.decimals,
      start: utc(input.start),
      cliff: utc(input.cliff),
      end: utc(input.end),
    }
    calc = vest({ ...plan, now: asOf ? utc(asOf) : undefined })
  } catch (e) {
    err = getError(e)
  }
  const record = {
    network: 'devnet',
    program: 'Streamflow V2',
    mint: input.mint,
    recipient: input.recipient,
    ...plan,
  }
  const problem =
    err ||
    (!valid(input.mint) || !valid(input.recipient)
      ? 'Supply both a devnet mint and a recipient wallet to simulate.'
      : '')
  return (
    <div className="studioGrid">
      <div className="stack">
        <article className="panel piece">
          <div className="piecehead">
            <CalendarClock />
            <h3>Vesting schedule</h3>
          </div>
          <p className="fine">
            Use a devnet mint with fixed supply. All times are UTC. The first installment unlocks one period
            after the cliff.
          </p>
          <div className="formGrid">
            {field('mint', 'Devnet mint', 'text', true)}
            {field('recipient', 'Beneficiary address', 'text', true)}
            {field('amount', 'Tokens to vest')}
            {field('decimals', 'Mint decimals')}
            {field('start', 'Start', 'datetime-local')}
            {field('cliff', 'Cliff', 'datetime-local')}
            {field('end', 'End', 'datetime-local')}
            <Field
              kind="datetime-local"
              title="Calculate as of (blank for now)"
              value={asOf}
              onChange={when}
            />
          </div>
          <button
            className="btn bottom"
            disabled={!calc}
            onClick={() =>
              download('PactLock_schedule.json', {
                status: 'Unfunded plan',
                record,
                calculatedAt: asOf ? utc(asOf) : new Date().toISOString(),
                calc,
              })
            }
          >
            <Download size={15} />
            Export schedule
          </button>
        </article>
        <Devnet
          {...props}
          disabled={problem}
          record={record}
          label="Fund test vesting"
          summary={
            'Streamflow V2 · ' +
            (input.amount || '0') +
            ' tokens to ' +
            short(input.recipient) +
            '. Neither party can cancel. Start at least two minutes in the future. Fees are included in the simulation. Claim through a compatible Streamflow devnet client.'
          }
          build={(kit, owner) =>
            kit.buildVesting({ owner, ...plan!, mint: input.mint, recipient: input.recipient })
          }
        />
      </div>
      <aside className="stack">
        <article className="panel piece">
          <div className="piecehead">
            <LockKeyhole />
            <h3>Release preview</h3>
          </div>
          {err || !calc ? (
            <p className="fine">{err}</p>
          ) : (
            <>
              <h2>{calc.vested}</h2>
              <p className="fine">Tokens vested at the selected time</p>
              <div className="tradeBar">
                <div style={{ width: (100 * Number(calc.vested)) / Number(input.amount) + '%' }} />
              </div>
              {Object.entries({
                Remaining: calc.remaining,
                Installments: calc.installments,
                'Tokens per release': calc.amountPerPeriod,
                'Interval (seconds)': calc.periodSeconds,
                'Next unlock (UTC)': calc.nextUnlock?.replace('T', ' ').slice(0, 19) || 'Complete',
              }).map(([key, v]) => (
                <div key={key} className="fact">
                  <span>{key}</span>
                  <b>{v}</b>
                </div>
              ))}
            </>
          )}
        </article>
        <article className="panel piece">
          <h3>What’s locked?</h3>
          <p className="fine">
            A schedule is a calculation. Confirm the stream on the devnet explorer before treating it as
            funded. This tool cannot lock existing mainnet PACT.
          </p>
          <p className="fine">
            Separate PactLock contract code for time locks and performance bonds is under development. It
            has no live vaults here.
          </p>
        </article>
      </aside>
    </div>
  )
}
export function Promises(props: Props) {
  const { book, setBook, notify, r } = props
  const blank = {
    mint: r.mint,
    owner: book.profile.wallet,
    goal: '',
    due: '',
    evidence: '',
    state: 'Proposed' as Commitment['state'],
    previous: '',
  }
  const [draft, set] = useState(blank),
    [error, fail] = useState(''),
    [chosen, pick] = useState(''),
    [saving, busy] = useState(false)
  const selected = book.commits.find((x) => x.digest === chosen)
  const field = (k: keyof typeof draft, title: string, kind = 'text', placeholder = '') => (
    <Field
      {...{ title, kind, placeholder }}
      wide
      value={draft[k]}
      onChange={(v) => set({ ...draft, [k]: v })}
    />
  )
  async function add() {
    fail('')
    if (!valid(draft.mint) || !valid(draft.owner))
      return fail('Enter a mint address and a public signer address.')
    if (!draft.goal.trim() || !draft.due) return fail('Enter a specific milestone and due date.')
    if ((draft.evidence || draft.state === 'Evidence submitted') && !validHttps(draft.evidence))
      return fail('Use an HTTPS evidence link.')
    if (book.commits.length >= 100)
      return fail('Export your record history. This workspace has reached 100 entries.')
    busy(true)
    try {
      const base = { id: crypto.randomUUID(), at: Date.now(), ...draft }
      const item = { ...base, digest: await digest(base) }
      setBook((b) => ({ ...b, commits: [item, ...b.commits] }))
      set(blank)
      pick(item.digest)
      notify('Record added · self-reported')
    } catch (e) {
      fail(getError(e))
    } finally {
      busy(false)
    }
  }
  return (
    <>
      <div className="studioGrid">
        <div className="stack">
          <article className="panel piece">
            <div className="piecehead">
              <FileCheck2 />
              <h3>{draft.previous ? 'Append an update' : 'New commitment'}</h3>
            </div>
            <p className="fine">
              Track deliverables, treasury spending, loan repayments and disputes. Records stay in this
              workspace until exported. A linked document still needs independent review.
            </p>
            <div className="formGrid">
              {field('mint', 'Token mint')}
              {field('owner', 'Declared signer', 'text', 'Public wallet address')}
              {field(
                'goal',
                'Measurable milestone',
                'area',
                'Describe what is due, the amount and how to check it.',
              )}
              <Field
                title="Due date (UTC)"
                kind="date"
                value={draft.due}
                onChange={(due) => set({ ...draft, due })}
              />
              <label className="field">
                <span>Claim status</span>
                <select
                  value={draft.state}
                  onChange={(e) => set({ ...draft, state: e.target.value as Commitment['state'] })}
                >
                  {['Proposed', 'Evidence submitted', 'Disputed', 'Withdrawn'].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {field('evidence', 'Supporting evidence', 'text', 'https://')}
            </div>
            {error && (
              <p role="alert" className="bad">
                {error}
              </p>
            )}
            <div className="actions bottom">
              <button disabled={saving} onClick={add} className="btn primary">
                <Plus size={16} />
                Record milestone
              </button>
              {draft.previous && (
                <button className="btn" onClick={() => set(blank)}>
                  Cancel update
                </button>
              )}
            </div>
          </article>
          {selected && (
            <Devnet
              {...props}
              ownerCheck={selected.owner}
              record={selected}
              label="Sign a devnet declaration"
              summary={
                'Record a digest of ' +
                short(selected.digest, 7) +
                ' in a public memo. This needs a devnet mint. A signature establishes who made the statement. It does not verify performance or creator ownership.'
              }
              build={(kit, owner, hash) =>
                kit.buildMemo({
                  owner,
                  mint: selected.mint,
                  commitment: 'PactLaunch declaration v1 ' + hash,
                })
              }
            />
          )}
        </div>
        <aside className="stack">
          <article className="panel piece">
            <div className="piecehead">
              <History />
              <h3>Record history</h3>
              <small>{book.commits.length}</small>
            </div>
            {!book.commits.length && (
              <p className="fine">No commitments recorded. Updates keep a reference to the prior digest.</p>
            )}
            {book.commits.map((x) => (
              <div className="entry" key={x.id}>
                <span className={'flag ' + (x.state === 'Disputed' ? 'warn' : 'info')}>{x.state}</span>
                <p>{x.goal}</p>
                <p className="fine">
                  {short(x.mint)} · Due {x.due}
                </p>
                <p className="fine">Signer {short(x.owner)} · Self-reported</p>
                {x.evidence && validHttps(x.evidence) && (
                  <Link href={x.evidence}>Evidence · {new URL(x.evidence).hostname}</Link>
                )}
                <div className="fact">
                  <span>Digest</span>
                  <span className="mono">
                    {short(x.digest)}
                    <CopyButton value={x.digest} what="digest" />
                  </span>
                </div>
                {x.previous && <p className="fine">Updates {short(x.previous)}</p>}
                <div className="actions">
                  <button
                    className="textButton"
                    onClick={() => {
                      pick(x.digest)
                      set({
                        mint: x.mint,
                        goal: x.goal,
                        owner: x.owner,
                        evidence: x.evidence,
                        due: x.due,
                        previous: x.digest,
                        state: x.state,
                      })
                    }}
                  >
                    Update
                  </button>
                  <button className="textButton" onClick={() => pick(x.digest)}>
                    {chosen === x.digest ? 'Selected' : 'Select to sign'}
                  </button>
                  <button
                    className="icon"
                    title="Export record"
                    onClick={() => download('PactLaunch_record.json', x)}
                  >
                    <Download size={15} />
                  </button>
                </div>
              </div>
            ))}
          </article>
        </aside>
      </div>
    </>
  )
}
export function Profile({ book, setBook, notify }: Props) {
  const [p, set] = useState(book.profile)
  return (
    <div className="columns">
      <article className="panel piece">
        <div className="piecehead">
          <Settings2 />
          <h3>Creator details</h3>
        </div>
        <div className="formGrid">
          {Object.entries({
            name: 'Display name',
            website: 'Website (HTTPS)',
            wallet: 'Public wallet',
            bio: 'About the project',
          }).map(([k, title]) => (
            <Field
              key={k}
              wide
              title={title}
              kind={k === 'bio' ? 'area' : 'text'}
              value={p[k as keyof typeof p]}
              onChange={(v) => set({ ...p, [k]: v })}
            />
          ))}
        </div>
        <button
          className="btn primary bottom"
          onClick={() => {
            if ((p.wallet && !valid(p.wallet)) || (p.website && !validHttps(p.website)))
              return notify('Check the wallet and HTTPS website.')
            setBook((b) => ({ ...b, profile: p }))
            notify('Updated workspace profile')
          }}
        >
          Save details
        </button>
      </article>
      <article className="panel piece">
        <h3>Workspace data</h3>
        <p className="fine">
          Profile details prefill new drafts. They don’t establish wallet ownership. This export contains
          your saved mints, profile, watches, alerts, commitments, test receipts and drafts. Keep it
          private.
        </p>
        <button className="btn" onClick={() => download('PactLaunch_workspace.json', book)}>
          <FileDown size={15} />
          Export workspace
        </button>
        <div className="fact">
          <span>Drafts</span>
          <b>{book.drafts.length}</b>
        </div>
        <div className="fact">
          <span>Watched wallets</span>
          <b>{book.watches.length}</b>
        </div>
        <div className="fact">
          <span>Records</span>
          <b>{book.commits.length}</b>
        </div>
      </article>
    </div>
  )
}
