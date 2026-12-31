import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  FolderOpen,
  Menu,
  X,
  LockKeyhole,
  ScrollText,
  BookOpen,
  ShieldCheck,
} from 'lucide-react'
import type { Draft } from '../lib/book'
import { Coin } from './coin'
import { valid } from '../lib/feeds'

export type TokenIdentity = Pick<Draft, 'name' | 'symbol'>
type TokenReference = { mint: string; symbol: string }

export function Launchpad({
  nav,
  start,
  drafts,
  recent,
  saved,
  research,
}: {
  nav: (view: string) => void
  start: (token: TokenIdentity) => void
  drafts: Draft[]
  recent: TokenReference[]
  saved: TokenReference[]
  research: (mint: string) => void
}) {
  const [menu, toggle] = useState(false)
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [error, setError] = useState('')
  const [mint, setMint] = useState('')
  const [researchError, setResearchError] = useState('')
  const code = symbol.trim().replace(/^\$/, '')
  const ticker = code.toUpperCase()
  const validTicker = /^[a-zA-Z0-9]{2,10}$/.test(code)
  return (
    <div
      className="pad"
      onKeyDown={(event) => {
        if (event.key === 'Escape') toggle(false)
      }}
    >
      <header className="padHeader">
        <div className="padWidth padBar">
          <a className="padBrand" href="./" aria-label="VouchForge home">
            <img src="./vouchforge.svg" width="35" height="35" alt="" />
            <span>
              Vouch<b>Forge</b>
            </span>
          </a>
          <nav id="padNav" className={menu ? 'expanded' : ''} aria-label="Main">
            <a href="./" aria-current="page">
              Launchpad
            </a>
            <button onClick={() => nav('PactLock')}>Vesting</button>
            <button onClick={() => nav('Commitments')}>Commitments</button>
            <button onClick={() => nav('Overview')}>Research</button>
          </nav>
          <button className="padWorkspace" onClick={() => nav(drafts.length ? 'Launch studio' : 'Profile')}>
            <FolderOpen size={17} />
            {drafts.length ? 'My drafts (' + drafts.length + ')' : 'Workspace'}
          </button>
          <button
            className="padMenu"
            aria-label="Menu"
            aria-expanded={menu}
            aria-controls="padNav"
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main>
        <section className="padHero" aria-labelledby="padTitle">
          <div className="padWidth padGrid">
            <div className="padIntro">
              <div className="padNet">
                <svg width="19" height="16" viewBox="0 0 22 18" aria-hidden="true">
                  <path fill="#69e7bf" d="M4 0H22L18 4H0Z" />
                  <path fill="#88acf9" d="M0 7H18L22 11H4Z" />
                  <path fill="#ba87ff" d="M4 14H22L18 18H0Z" />
                </svg>
                Solana devnet
              </div>
              <h1 id="padTitle">
                Launch your token
                <br />
                on <span>Solana.</span>
              </h1>
              <p>Define your supply, plan vesting and test your first mint with devnet SOL.</p>
              <form
                autoComplete="off"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (new TextEncoder().encode(name.trim()).length > 32)
                    return setError('Use a token name of 32 bytes or less.')
                  if (symbol.trim() && !validTicker)
                    return setError('Use 2–10 letters or digits for your ticker.')
                  start({ name: name.trim(), symbol: ticker })
                }}
              >
                <label>
                  Token name
                  <input
                    placeholder="Your token name"
                    value={name}
                    spellCheck={false}
                    onChange={(e) => {
                      setName(e.target.value)
                      setError('')
                    }}
                  />
                </label>
                <label>
                  Ticker
                  <input
                    placeholder="TOKEN"
                    value={symbol}
                    autoCapitalize="characters"
                    spellCheck={false}
                    onChange={(e) => {
                      setSymbol(e.target.value)
                      setError('')
                    }}
                  />
                </label>
                {error && <div role="alert">{error}</div>}
                <button type="submit">
                  Start a launch <ArrowRight size={18} />
                </button>
                <small>No wallet needed to draft. Test tokens only.</small>
              </form>
            </div>
            <Coin ticker={validTicker ? ticker : ''} />
          </div>
        </section>
        <section className="padProject" aria-labelledby="projectTitle">
          <div className="padWidth padProjectInner">
            <div className="padMark">
              <img alt="" src="./vouchforge.svg" width="42" height="42" />
            </div>
            <div className="padProjectCopy">
              <h2 id="projectTitle">
                VouchForge <span>Devnet preview</span>
              </h2>
              <p>Mainnet launches are not available yet. Draft and test your launch on Solana devnet.</p>
            </div>
            <form
              className="padLookup"
              onSubmit={(event) => {
                event.preventDefault()
                const address = mint.trim()
                if (!valid(address)) {
                  setResearchError('Enter a valid Solana token mint address.')
                  return
                }
                setResearchError('')
                research(address)
              }}
            >
              <label>
                Research a token
                <input
                  aria-label="Solana mint to research"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Paste a Solana mint"
                  value={mint}
                  onChange={(event) => {
                    setMint(event.target.value)
                    setResearchError('')
                  }}
                />
              </label>
              <button type="submit">
                Research <ArrowUpRight size={15} />
              </button>
              {researchError && <small role="alert">{researchError}</small>}
            </form>
          </div>
        </section>
        <section className="padWidth padTools" aria-label="Launch tools">
          <button onClick={() => nav('PactLock')}>
            <LockKeyhole />
            <span>
              <strong>Plan vesting</strong>Preview a Streamflow release schedule.
            </span>
            <ArrowUpRight />
          </button>
          <button onClick={() => nav('Commitments')}>
            <ScrollText />
            <span>
              <strong>Track commitments</strong>Record milestones and link evidence.
            </span>
            <ArrowUpRight />
          </button>
          <button onClick={() => nav('Guide')}>
            <BookOpen />
            <span>
              <strong>Read the guide</strong>Learn how to test a mint on devnet.
            </span>
            <ArrowUpRight />
          </button>
          <button onClick={() => nav('Transparency Center')}>
            <ShieldCheck />
            <span>
              <strong>Transparency Center</strong>Review sources and platform disclosures.
            </span>
            <ArrowUpRight />
          </button>
        </section>
        <section className="padWidth padEvidence" aria-labelledby="padEvidenceTitle">
          <div className="padResearchHeading">
            <div>
              <span>THE VOUCHFORGE APPROACH</span>
              <h2 id="padEvidenceTitle">Evidence before hype.</h2>
            </div>
            <p>Research is read-only. No automated check can guarantee a token is safe.</p>
          </div>
          <div className="padResearchGrid">
            <article className="padResearchCard">
              <h3>Sources, not just scores</h3>
              <p>See where token facts come from and distinguish on-chain data from provider reports.</p>
            </article>
            <article className="padResearchCard">
              <h3>Unknown means unknown</h3>
              <p>Missing data and partial holder coverage are labeled, not treated as proof of safety.</p>
            </article>
            <article className="padResearchCard">
              <h3>Take the evidence with you</h3>
              <p>Download a token evidence brief with sources, coverage, and retrieval information.</p>
            </article>
          </div>
          <button onClick={() => nav('Transparency Center')}>
            Explore the Transparency Center <ArrowRight size={15} />
          </button>
        </section>
        <section className="padWidth padResearch" aria-label="Research dashboard">
          <div className="padResearchHeading">
            <div>
              <span>YOUR WORKSPACE</span>
              <h2>Continue your research</h2>
            </div>
            <p>Recent reports and saved mints stay in this browser workspace.</p>
          </div>
          <div className="padResearchGrid">
            <article className="padResearchCard">
              <h3>Recent reports</h3>
              {recent.length ? (
                recent.map((item) => (
                  <button
                    className="padResearchRow"
                    key={item.mint}
                    onClick={() => research(item.mint)}
                  >
                    <strong>{item.symbol || 'Solana token'}</strong>
                    <span className="mono">
                      {item.mint.slice(0, 6)}…{item.mint.slice(-5)}
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                ))
              ) : (
                <p>No recent reports are saved on this device.</p>
              )}
            </article>
            <article className="padResearchCard">
              <h3>Saved tokens</h3>
              {saved.length ? (
                saved.map((item) => (
                  <button
                    className="padResearchRow"
                    key={item.mint}
                    onClick={() => research(item.mint)}
                  >
                    <strong>{item.symbol || 'Solana token'}</strong>
                    <span className="mono">
                      {item.mint.slice(0, 6)}…{item.mint.slice(-5)}
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                ))
              ) : (
                <p>Save a token report to find it here later.</p>
              )}
            </article>
            <article className="padResearchCard padFeedState">
              <h3>Live launch discovery</h3>
              <p>
                Trending, new, and graduated token feeds are not connected in this deployment. No rankings
                or market figures are fabricated.
              </p>
              <button onClick={() => nav('Transparency Center')}>
                See our evidence standards <ArrowRight size={15} />
              </button>
            </article>
          </div>
        </section>
      </main>
    </div>
  )
}
