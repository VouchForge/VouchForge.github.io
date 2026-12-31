'use client'
import { useEffect, useState } from 'react'
import { ArrowUpRight, ChartNoAxesCombined, ExternalLink } from 'lucide-react'
import { type Report, money, number } from '../lib/report'
import { VFORG } from '../lib/feeds'
import { trades } from '../lib/baseline'
import { frames, candles, type Point } from '../lib/chart'
const launchPoints = trades.map((t, i) => ({ x: i + 1, y: t.usd / Math.abs(t.qty), vol: t.usd }))
export function Price({
  r,
  go,
  tick,
  archive,
}: {
  r: Report
  go: (s: string) => void
  tick: number
  archive: boolean
}) {
  const pact = r.mint === VFORG,
    pair = r.pairs[0]?.pair
  const [frame, setFrame] = useState(pact ? 'Launch' : '1D'),
    [series, setSeries] = useState<Point[]>([]),
    [pending, setPending] = useState(false),
    [cursor, setCursor] = useState(-1)
  const launch = frame === 'Launch'
  useEffect(() => {
    let ok = true
    setCursor(-1)
    setSeries([])
    setPending(false)
    if (!launch && pair) {
      setPending(true)
      ;(async () => {
        let a: Point[] = []
        try {
          if (!document.documentElement.dataset.portable) {
            const response = await fetch(
              '/api/history?mint=' + r.mint + '&pair=' + pair + '&frame=' + frame,
              { signal: AbortSignal.timeout(6800) },
            )
            if (response.ok) a = (await response.json()) as Point[]
          }
        } catch {}
        if (!a.length) a = await candles(r.mint, pair, frame)
        if (ok) {
          setSeries(a)
          setPending(false)
        }
      })()
    }
    return () => {
      ok = false
    }
  }, [pair, r.mint, frame, launch, tick])
  const pts = launch ? launchPoints : series,
    n = pts.length
  const high = Math.max(...pts.map((p) => p.y)),
    low = Math.min(...pts.map((p) => p.y)),
    maxV = Math.max(...pts.map((p) => p.vol), 0.01)
  const range = high - low || high * 0.03,
    top = high + range * 0.14,
    bottom = low - range * 0.14
  const price = (v: number) => money(v, false)
  const x = (i: number) => 6 + (588 * (pts[i].x - pts[0].x)) / (pts[n - 1].x - pts[0].x || 1)
  const y = (p: Point) => 9 + (146 * (top - p.y)) / (top - bottom)
  const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i) + ',' + y(p)).join(' ')
  const i = cursor >= 0 && cursor < n ? cursor : n - 1
  const active = pts[i],
    s = r.stats['24h'],
    total = s.buys != null && s.sells != null ? s.buys + s.sells : 0
  function nearest(f: number) {
    let best = 0
    for (let j = 1; j < n; j++) if (Math.abs(x(j) - 600 * f) < Math.abs(x(best) - 600 * f)) best = j
    setCursor(best)
  }
  return (
    <article className="panel price piece">
      <div className="piecehead">
        <ChartNoAxesCombined />
        <h3>{launch ? 'Launch trades' : 'Price history'}</h3>
        <div className="segment">
          {[...(pact ? ['Launch'] : []), ...(archive ? [] : frames)].map((f) => (
            <button
              key={f}
              onClick={() => {
                setCursor(-1)
                setFrame(f)
              }}
              aria-pressed={frame === f}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      {n >= 2 ? (
        <>
          <div className="quote">
            <strong>{price(active.y)}</strong>
            <span>
              {launch ? 'Swap ' + (i + 1) + ' of ' + n : new Date(active.x).toLocaleString()} ·{' '}
              {money(active.vol)} {launch ? 'traded' : 'volume'}
            </span>
          </div>
          <div className="plotwrap">
            <div
              className="plot"
              role="slider"
              tabIndex={0}
              aria-label="Historical price, use arrow keys to inspect"
              aria-valuemin={1}
              aria-valuemax={n}
              aria-valuenow={i + 1}
              aria-valuetext={price(active.y)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  setCursor(Math.max(0, Math.min(n - 1, i + (e.key === 'ArrowRight' ? 1 : -1))))
                }
              }}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                nearest((e.clientX - rect.left) / rect.width)
              }}
              onPointerLeave={() => setCursor(-1)}
            >
              <svg viewBox="0 0 600 204" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#ffbd40" stopOpacity=".24" />
                    <stop offset="100%" stopColor="#ffbd40" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 1, 2, 3].map((j) => (
                  <path
                    key={j}
                    stroke="#384247"
                    strokeWidth="1"
                    strokeDasharray="3,4"
                    d={'M0,' + (9 + (j * 146) / 3) + 'h600'}
                  />
                ))}
                <path d={path + ' L594 164 L6 164Z'} fill="url(#shade)" />
                <path
                  d={path}
                  stroke="#ffc75d"
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="2.4"
                  fill="none"
                  strokeLinejoin="round"
                />
                {pts.map((p, j) => (
                  <g key={j}>
                    <rect
                      x={x(j) - Math.min(5, 210 / n)}
                      y={201 - (35 * p.vol) / maxV}
                      width={Math.min(10, 420 / n)}
                      height={Math.max(1, (35 * p.vol) / maxV)}
                      rx="1"
                      fill={
                        (launch ? trades[j].qty > 0 : p.y >= (pts[j - 1]?.y ?? 0)) ? '#52bca6' : '#f38e7e'
                      }
                      opacity={i === j ? 1 : 0.66}
                    />
                  </g>
                ))}
                <path d={'M' + x(i) + ',0v204'} stroke="#afae9e" strokeWidth="1" strokeDasharray="4,4" />
              </svg>
              <i style={{ left: x(i) / 6 + '%', top: y(active) / 2.04 + '%' }} />
            </div>
            <div className="yaxis">
              {[0, 1, 2, 3].map((j) => (
                <span key={j}>{price(top - ((top - bottom) * j) / 3)}</span>
              ))}
            </div>
          </div>
          <div className="ticks">
            {[0, 0.333, 0.667, 1].map((f) => {
              const j = Math.round(f * (n - 1))
              return (
                <span key={f}>
                  {launch
                    ? '#' + (j + 1)
                    : new Date(pts[j].x).toLocaleString(
                        'en-US',
                        frame === '7D'
                          ? { month: 'short', day: 'numeric' }
                          : { hour: '2-digit', minute: '2-digit', hour12: false },
                      )}
                </span>
              )
            })}
          </div>
          <div className="plotfoot spread">
            <span>
              {launch ? 'Dec 30, 2026 · USD per VFORG by swap' : 'GeckoTerminal · USD close per interval'}
            </span>
            <button onClick={() => go(launch ? 'Ledger' : 'Markets')}>
              {launch ? 'View ledger' : 'View pools'}
              <ArrowUpRight size={14} />
            </button>
          </div>
        </>
      ) : (
        <div className="noplot">
          {pending ? (
            'Getting pool prices…'
          ) : (
            <>
              <h2>{money(r.price)}</h2>
              <p>{!pair ? 'No indexed pool for a price series.' : 'Too few observations in this range.'}</p>
              {total > 0 && (
                <>
                  <div className="tradeBar">
                    <div style={{ width: (100 * s.buys) / total + '%' }} />
                  </div>
                  <div className="spread">
                    <span>{number(s.buys)} buys</span>
                    <span>{number(s.sells)} sells · 24h</span>
                  </div>
                </>
              )}
              <a href={'https://dexscreener.com/solana/' + r.mint} target="_blank" rel="noreferrer">
                Check DEX Screener <ExternalLink size={14} />
              </a>
            </>
          )}
        </div>
      )}
    </article>
  )
}
