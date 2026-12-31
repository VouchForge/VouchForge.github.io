// Keep the preview local. No logo or metadata is uploaded with a draft.
export function Coin({ ticker }: { ticker: string }) {
  return (
    <svg className="padCoin" viewBox="0 0 620 530" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="brass" x1=".12" y1=".08" x2=".88" y2=".95">
          <stop stopColor="#ad6017" />
          <stop offset=".14" stopColor="#fff1ba" />
          <stop offset=".32" stopColor="#ecad46" />
          <stop offset=".52" stopColor="#8e480c" />
          <stop offset=".66" stopColor="#e9a338" />
          <stop offset=".83" stopColor="#fff4c7" />
          <stop offset="1" stopColor="#965317" />
        </linearGradient>
        <linearGradient id="edge" x2="0" y2="1">
          <stop stopColor="#ffe3a0" />
          <stop offset=".16" stopColor="#a55c16" />
          <stop offset=".28" stopColor="#e49325" />
          <stop offset=".39" stopColor="#ffe5a3" />
          <stop offset=".52" stopColor="#ecac40" />
          <stop offset=".7" stopColor="#60300a" />
          <stop offset=".85" stopColor="#ba6f1f" />
          <stop offset="1" stopColor="#ffdb89" />
        </linearGradient>
        <linearGradient id="face" x1=".3" y1="0" x2=".7" y2="1">
          <stop stopColor="#323035" />
          <stop offset=".25" stopColor="#1a1b20" />
          <stop offset=".56" stopColor="#0c0e12" />
          <stop offset=".94" stopColor="#222328" />
          <stop offset="1" stopColor="#111217" />
        </linearGradient>
        <linearGradient id="inlay" x1="0" y1="0" x2=".8" y2="1">
          <stop stopColor="#ffdc81" />
          <stop offset=".23" stopColor="#fff5c5" />
          <stop offset=".47" stopColor="#ffce61" />
          <stop offset=".72" stopColor="#c37e22" />
          <stop offset="1" stopColor="#ffe7a5" />
        </linearGradient>
        <radialGradient id="aura">
          <stop stopColor="#f4af45" stopOpacity=".26" />
          <stop offset=".66" stopColor="#b57423" stopOpacity=".09" />
          <stop offset="1" stopColor="#ffbb38" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="glint">
          <stop stopColor="#fff" />
          <stop offset=".1" stopColor="#ffeaaf" />
          <stop offset=".3" stopColor="#ffba40" stopOpacity=".5" />
          <stop offset="1" stopColor="#fb9d27" stopOpacity="0" />
        </radialGradient>
        <path
          id="emblem"
          fillRule="evenodd"
          d="M64 2 120 34V94L64 126 8 94V34ZM64 11 16 39V89L64 117 112 89V39ZM21 42 64 17 98 37V54L64 34 32 53V74L20 81ZM107 43 95 36V65L64 82 46 72 31 81 64 100 107 75ZM64 45 90 60 64 75 38 60Z"
        />
        <path id="rimTop" d="M-148 0a148 148 0 1 1 296 0" />
        <path id="rimBottom" d="M-160 0a160 160 0 0 0 320 0" />
        <path id="orbit" d="M-304 0a304 84 0 0 0 608 0" />
        <path id="engraving" d="M0 -131Q38 -108 0 -88Q-38 -108 0 -131Z" />
        <g id="coinStar" fill="url(#glint)">
          <circle r="14" />
          <path d="M0 -10 1 0 0 10 -1 0Z M-17 0 0 1 17 0 0 -1Z" fill="#fff7c8" />
        </g>
      </defs>
      <g transform="translate(317 249)">
        <ellipse rx="297" ry="249" fill="url(#aura)" />
        <ellipse cy="225" rx="195" ry="23" fill="url(#aura)" />
        <g stroke="#ffd48d" strokeWidth=".85">
          <circle r="233" strokeDasharray="2 7" opacity=".28" />
          <circle r="218" opacity=".1" />
          <ellipse rx="304" ry="84" transform="rotate(-20)" opacity=".27" />
          <ellipse rx="291" ry="115" transform="rotate(22)" opacity=".21" strokeDasharray="4 7" />
        </g>
        <g transform="rotate(18)">
          <path
            d="M-12 -192H12A154 192 0 0 1 12 192H-12A154 192 0 0 1 -12 -192Z"
            fill="url(#edge)"
            stroke="#6e3c17"
            strokeWidth="1"
          />
          {Array.from({ length: 105 }, (_, i) => {
            const a = ((i + 0.5) * Math.PI) / 105
            return (
              <path
                key={i}
                d={'M' + (12 - 154 * Math.sin(a)) + ' ' + 192 * Math.cos(a) + 'h-24'}
                stroke="#3c1c02"
                strokeOpacity=".64"
                strokeWidth={2.4 * Math.sin(a)}
              />
            )
          })}
          <g transform="translate(12 0) scale(.8 1)">
            <circle r="192" fill="url(#brass)" stroke="url(#inlay)" strokeWidth="1.5" />
            <circle r="188" stroke="#452305" strokeWidth="1" />
            <circle r="183" stroke="#572e0f" strokeWidth="6" strokeDasharray="1.4 3.2" />
            <circle r="176" fill="url(#face)" stroke="#351d07" strokeWidth="3" />
            <circle r="173" stroke="url(#inlay)" strokeWidth="2" />
            <circle r="169" stroke="url(#brass)" strokeWidth="1" strokeDasharray="1 5" />
            <circle r="139" stroke="url(#brass)" strokeWidth="3" />
            <circle r="134" stroke="url(#inlay)" strokeWidth=".8" />
            <g stroke="#d3ac70" strokeWidth=".6" opacity=".32">
              {Array.from({ length: 60 }, (_, i) => (
                <use href="#engraving" key={i} transform={'rotate(' + i * 6 + ')'} />
              ))}
            </g>
            <g
              fill="url(#inlay)"
              fontFamily="DM, monospace"
              fontSize="16"
              textAnchor="middle"
              letterSpacing="6"
            >
              <text>
                <textPath href="#rimTop" startOffset="50%">
                  PACTLAUNCH
                </textPath>
              </text>
              <text>
                <textPath href="#rimBottom" startOffset="50%">
                  SOLANA
                </textPath>
              </text>
            </g>
            <g fill="url(#inlay)">
              {[-1, 1].map((dir) => (
                <g key={dir} transform={'translate(' + dir * 154 + ' 0)'}>
                  <path d="M0 -9 5 0 0 9 -5 0Z" />
                  <circle cy="21" r="1.8" />
                  <circle cy="-21" r="1.8" />
                </g>
              ))}
            </g>
            {ticker ? (
              <text
                textAnchor="middle"
                y="1"
                dominantBaseline="middle"
                fill="url(#inlay)"
                fontFamily="Manrope, sans-serif"
                fontWeight="700"
                fontSize={Math.min(64, 290 / (ticker.length + 1))}
              >
                ${ticker}
              </text>
            ) : (
              <g transform="translate(-90 -90) scale(1.4)" strokeLinejoin="round">
                <use href="#emblem" y="4" x="-2" fill="#5d330b" stroke="#281707" strokeWidth="2" />
                <use href="#emblem" y="2" x="-1" fill="url(#edge)" />
                <use href="#emblem" fill="url(#inlay)" stroke="#ffe3a0" strokeWidth=".85" />
              </g>
            )}
          </g>
        </g>
        <g transform="rotate(-20)">
          <use href="#orbit" stroke="#f9c36c" strokeWidth=".9" opacity=".62" />
          <use href="#coinStar" x="-227" y="56" />
          <use href="#coinStar" x="271" y="38" />
        </g>
        <use href="#coinStar" x="-105" y="-123" transform="scale(1.06)" />
        <use href="#coinStar" x="136" y="-173" />
      </g>
    </svg>
  )
}
