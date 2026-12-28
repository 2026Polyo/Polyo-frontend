import { memo } from "react";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";

const sway = keyframes`
  from { transform: rotate(-3.5deg); }
  to { transform: rotate(3.5deg); }
`;

const Landscape = styled.div`
  position: absolute;
  inset: var(--tree-top) 0 var(--tree-bottom);
  pointer-events: none;
  --horizon: 19%;
  .banks {
    position: absolute;
    bottom: -30px;
    width: 100%;
    height: calc(var(--horizon) + 30px);
  }
  &::after {
    content: "";
    position: absolute;
    inset: calc(100% + 29px) 0 auto;
    height: var(--tree-bottom);
    background: #f6fcff;
  }
  .pine {
    position: absolute;
    bottom: 6%;
    translate: -50% 0;
    color: #601025;
    opacity: .43;
  }
  .garland {
    position: absolute;
    inset: 0 min(380px, 37%) 0 12px;
  }
  .star {
    position: absolute;
    top: 0;
    translate: -50% 0;
    width: clamp(15px, 2.4vw, 36px);
    color: #ffda87;
    opacity: .78;
    filter: drop-shadow(0 0 6px #ffb94980);
  }
  .star::before {
    content: "";
    position: absolute;
    left: 50%;
    bottom: 100%;
    height: calc(var(--drop) + 22px);
    width: 1px;
    background: linear-gradient(transparent, #ffe5a880 55%);
  }
  .star svg { display: block; margin-top: -1px; }
  @media (prefers-reduced-motion: no-preference) {
    .star {
      transform-origin: 50% calc(-1 * var(--drop) - 22px);
      animation: ${sway} 2.6s ease-in-out infinite alternate;
    }
    .star:nth-of-type(2) { animation-duration: 2.1s; animation-delay: -1.2s; }
    .star:nth-of-type(3) { animation-duration: 3s; animation-delay: -2.4s; }
    .star:nth-of-type(4) { animation-duration: 2.3s; animation-delay: -.6s; }
  }
  @media (max-width: 680px) {
    --horizon: 16%;
    .garland { inset-inline: 8px; }
    .star:nth-of-type(even) { display: none; }
    .pine { opacity: .34; }
  }
`;

const pines = [
  [0, 31], [5, 22], [9, 26], [14, 16], [18, 19], [23, 12],
  [58, 14], [63, 20], [68, 28], [72, 18], [77, 22],
  [83, 15], [89, 23], [94, 19], [99, 32],
];

export const WinterLandscape = memo(function WinterLandscape() {
  return (
    <Landscape aria-hidden>
      <div className="garland">
      {[[9, 12], [17, 5], [91, 16], [84, 7]].map(([left, drop]) => (
        <span key={left} className="star" style={{ left: left + "%", top: drop + "dvh", "--drop": drop + "dvh" } as React.CSSProperties}>
          <svg viewBox="0 0 40 44" fill="currentColor">
            <path d="M20 0 25 14 40 16 29 26 32 41 20 33 8 41 11 26 0 16 15 14Z" />
            <path d="M20 0 20 22 15 14ZM0 16 20 22 11 26ZM8 41 20 22 20 33ZM40 16 20 22 25 14Z" fill="#fff1bf"/>
          </svg>
        </span>
      ))}
      </div>
      {pines.map(([left, height]) => (
        <svg key={left} className="pine" style={{ left: left + "%", height: `min(${height}%, 24vw)` }}
          viewBox="0 0 80 150" fill="currentColor">
          <path d="M40 0Q31 31 17 48L28 46Q21 64 8 80L22 77Q15 94 0 112L34 108V150H46V108L80 112Q65 94 58 77L72 80Q59 64 52 46L63 48Q49 31 40 0Z"/>
        </svg>
      ))}
      <svg className="banks" viewBox="0 0 1200 160" preserveAspectRatio="none">
        <path fill="#98c7df" d="M0 43C160 14 270 66 423 51S710 13 905 49S1100 62 1200 26V160H0Z"/>
        <path fill="#d5effb" d="M0 28C210 30 210 117 470 70S720 50 874 80S1100 52 1200 52V160H0Z"/>
        <path fill="#f9fdff" d="M0 82C159 27 272 106 436 91S700 36 839 70S1040 115 1200 69V160H0Z"/>
        <path fill="#e2f3fb" d="M0 107Q127 77 298 111T670 102T1020 107L1200 83V160H0Z"/>
        <path fill="#f6fcff" d="M0 124C174 161 348 90 532 122S818 153 973 112Q1100 70 1200 111V160H0Z"/>
      </svg>
    </Landscape>
  );
});
