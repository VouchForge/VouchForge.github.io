// The ticker preview is decorative and does not upload metadata.
export function Coin({ ticker }: { ticker: string }) {
  return (
    <svg className="padCoin" viewBox="0 0 540 540" aria-hidden="true" fill="none">
      <defs>
        <radialGradient id="coinGlow">
          <stop stopColor="#0cd9d0" stopOpacity=".23" />
          <stop offset=".7" stopColor="#0cd9d0" stopOpacity=".06" />
          <stop offset="1" stopColor="#0cd9d0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="coinRing" x1="80" y1="50" x2="460" y2="490" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d8ffff" />
          <stop offset=".42" stopColor="#38e6d9" />
          <stop offset="1" stopColor="#077481" />
        </linearGradient>
      </defs>
      <circle cx="270" cy="270" r="265" fill="url(#coinGlow)" />
      <circle cx="270" cy="270" r="205" fill="#061014" stroke="url(#coinRing)" strokeWidth="2" />
      <circle cx="270" cy="270" r="194" stroke="#70fff0" strokeOpacity=".22" strokeWidth="1" />
      {ticker ? (
        <text
          x="270"
          y="270"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#d9fffa"
          fontFamily="Manrope, sans-serif"
          fontWeight="700"
          fontSize={Math.min(70, 345 / (ticker.length + 1))}
        >
          ${ticker}
        </text>
      ) : (
        <image href="./vouchforge.svg" x="95" y="95" width="350" height="350" />
      )}
    </svg>
  )
}
