import React from 'react'

/** Purpose-built marks for the about page; each assembles while the pointer is in its section (CSS-driven). */
export function AboutMark({ i }: { i: number }) {
  return (
    <div className={`amk amk-${i}`} aria-hidden="true">
      {i === 1 && (
        <svg viewBox="-50 -50 100 100">
          <circle className="seed" r="7" />
          <circle className="sat s1" cx="0" cy="-32" r="6" /><circle className="sat s2" cx="30" cy="-14" r="6" />
          <circle className="sat s3" cx="26" cy="20" r="6" /><circle className="sat s4" cx="-6" cy="34" r="6" />
          <circle className="sat s5" cx="-30" cy="16" r="6" /><circle className="sat s6" cx="-27" cy="-20" r="6" />
        </svg>
      )}
      {i === 2 && (
        <svg viewBox="-50 -50 100 100">
          <path className="tri" d="M -30 -6 L 30 -6 L 0 40 Z" />
          <circle className="bowl" r="22" />
        </svg>
      )}
      {i === 3 && (
        <svg viewBox="-50 -50 100 100">
          <circle className="eye e1" cx="-16" cy="-16" r="5.5" />
          <circle className="eye e2" cx="16" cy="-16" r="5.5" />
          <path className="mouth" d="M -26 4 A 26 26 0 0 0 26 4" />
        </svg>
      )}
      {i === 4 && (
        <svg viewBox="-50 -50 100 100">
          <circle className="head" cx="0" cy="-26" r="13" />
          <line className="arm" x1="-26" y1="-20" x2="26" y2="16" />
          <line className="leg" x1="26" y1="-20" x2="-26" y2="16" />
        </svg>
      )}
      {i === 5 && (
        <svg viewBox="-50 -50 100 100">
          <circle className="w w1" r="17" /><circle className="w w2" r="28" /><circle className="w w3" r="39" />
          <circle className="hit hb" cx="-9" cy="0" r="9" />
          <circle className="hit hr" cx="9" cy="0" r="9" />
        </svg>
      )}
      {i === 6 && (
        <svg viewBox="-50 -50 100 100">
          <circle className="bk b3" cx="20" cy="0" r="26" />
          <circle className="bk b2" cx="6" cy="0" r="26" />
          <circle className="fr" cx="-10" cy="0" r="26" />
        </svg>
      )}
      {i === 7 && (
        <svg viewBox="-50 -50 100 100">
          <line className="one" x1="-22" y1="-24" x2="-22" y2="24" />
          <circle className="zero" cy="0" />
          <g transform="translate(18,0)">
            <g className="handg"><line className="hand" x1="0" y1="0" x2="0" y2="-16" /></g>
            <circle className="pin" r="3" />
          </g>
        </svg>
      )}
    </div>
  )
}
