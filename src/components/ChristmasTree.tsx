import { memo, type CSSProperties } from "react";
import { FirTier, tierGeometry } from "./FirTier";
import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";
import { pieceBounds } from "../utils/pieceUtils";
import type { PieceInstance } from "../types";

// Anchor each ribbon on the snow lip in its tier's 400 x 180 viewBox.
const branches = [
  [4, 83, 143], [4, 317, 143],
  [3, 62, 145], [3, 200, 150], [3, 338, 145],
  [2, 65, 145], [2, 200, 150], [2, 335, 145],
  [1, 141, 154], [1, 259, 154], [1, 49, 144], [1, 351, 144],
];

export function ornament(piece: PieceInstance, index: number, width: number, height: number) {
  const [tier, x, y] = branches[index % branches.length];
  const branch = tierGeometry(tier);
  const knotX = width * (.5 + (x / 400 - .5) * branch.width / 100);
  const knotY = height * (branch.top + branch.height * y / 180) / 480;
  const cord = Math.min(21, height * .035);
  const { rows, cols } = pieceBounds(piece);
  const topRow = Math.min(...piece.cells.map(([row]) => row));
  const topCells = piece.cells.filter(([row]) => row === topRow);
  const [, column] = topCells.reduce((best, cell) =>
    Math.abs(cell[1] + .5 - cols/2) < Math.abs(best[1] + .5 - cols/2) ? cell : best);
  const hook = column + .5;
  const reach = Math.max(hook, cols - hook);
  const step = Math.max(4, Math.min(23, width * .077 / reach, height * .103 / rows));
  const offset = hook * step - 1;
  return { left: knotX - offset, top: knotY + cord, step, hook: offset, cord };
}

const grow = keyframes`
  0% { opacity: 0; transform: translateY(25%) scale(.14,.03); }
  30% { opacity: 1; }
  78% { transform: translateY(-2%) scale(1.035,1.06); }
  100% { transform: none; }
`;
const rise = keyframes`
  from { transform: scaleY(.06); }
  to { transform: scaleY(1); }
`;
const hang = keyframes`
  0% { transform: scaleY(.08) rotate(-6deg); opacity: 0; }
  28% { transform: scaleY(1.06) rotate(7deg); opacity: 1; }
  49% { transform: translateY(-2px) rotate(-9deg); }
  69% { transform: rotate(5deg); }
  85% { transform: rotate(-2deg); }
  100% { transform: none; }
`;

// Generate one stable snow field, independent of deck edits and game randomness.
function snowField(count: number) {
  let seed = 1225;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const depth = random() ** 2;
    const duration = 22 - depth * 13 + random() * 4;
    return {
      left: (random() * 104 - 2) + "%",
      "--rest": random() * 100 + "%",
      width: 1.6 + depth * 3.4,
      opacity: .26 + random() * .47,
      "--drift": (random() > .5 ? 1 : -1) * (6 + 19 * random()) + "px",
      animationDuration: duration + "s",
      animationDelay: -random() * duration + "s",
    } as CSSProperties;
  });
}

const snow = snowField(120);
const fall = keyframes`
  0% { transform: translate(0, -8px); }
  25% { transform: translate(var(--drift), 25dvh); }
  60% { transform: translate(calc(-.55 * var(--drift)), 60dvh); }
  85% { transform: translate(calc(.75 * var(--drift)), 85dvh); }
  100% { transform: translate(0, calc(100dvh + 8px)); }
`;

const Flakes = styled.div`
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  i {
    position: absolute;
    top: var(--rest);
    aspect-ratio: 1;
    border-radius: 50%;
    background: #f2fbff;
    box-shadow: 0 0 3px #e1fbff88;
  }
  @media (prefers-reduced-motion: no-preference) {
    i { top: 0; animation-name: ${fall}; animation-iteration-count: infinite; animation-timing-function: linear; }
  }
  @media (max-width: 680px) {
    i:nth-of-type(n+65) { display: none; }
  }
`;

export const Snowfall = memo(function Snowfall() {
  return <Flakes aria-hidden>{snow.map((style, i) => <i key={i} style={style} />)}</Flakes>;
});

export const WinterDeck = styled.main`
  && {
    --tree-top: 150px;
    --tree-bottom: 32px;
    background:
      radial-gradient(ellipse at 32% 60%, #287076, transparent 53%),
      linear-gradient(#081d38, #123e56 68%, #5795a1);
  }
  @media (max-width: 680px) {
    && {
      --tree-top: 142px;
      --tree-bottom: min(36dvh, 254px);
    }
  }
  .builder-body { z-index: 1; }
  &::before {
    content: "";
    position: absolute;
    inset: var(--tree-top) 0 var(--tree-bottom);
    pointer-events: none;
    background:
      radial-gradient(ellipse 98% 10% at 33% 103%, #edfaff 99%, transparent 100%),
      radial-gradient(ellipse 76% 13% at 100% 105%, #bce1f0 99%, transparent 100%);
  }
  &::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: var(--tree-bottom);
    background: #edfaff;
    pointer-events: none;
  }
  .builder-header h1 { color: #fff6cf; text-shadow: 0 4px #8c1b33; }
  .builder-body .builder-workspace { background: transparent; }
  .builder-toolbar h2, .builder-toolbar span { color: #f3fffd; }
  .builder-toolbar b { color: #ffe18b; }
  .builder-header .menu-primary, .builder-toolbar button {
    color: #fff8dc;
    background: linear-gradient(#ef5057,#b3213d);
    border-color: #ffdc83;
    box-shadow: inset 0 2px #ff9d8c, 0 3px #831a31;
  }
  .builder-body .builder-library {
    background: linear-gradient(145deg,#fff9e8,#ffeaca);
    border: 3px solid #ffe098;
    box-shadow: inset 0 0 0 3px white, 0 6px #99273a, 0 14px 32px #04172866;
  }
  .builder-library h2 { color: #174c40; }
  .builder-tabs { background: #e6d3b2; }
  .builder-tabs button { color: #54432d; }
  .builder-tabs button[aria-pressed="true"], .builder-check {
    background: #11624e;
    color: #fff7da;
  }
  .builder-palette button { border-color: #ead5ae; box-shadow: 0 3px #dfc698; }
  .builder-palette button[aria-pressed="true"] {
    background: #e1f5e8;
    border-color: #299272;
    box-shadow: 0 3px #14604b;
  }
`;

export const TreeSpace = styled.div`
  &&.builder-space {
    position: absolute;
    inset: var(--tree-top) min(380px, 37%) var(--tree-bottom) 12px;
    max-width: min(720px, 90dvh);
    margin-inline: auto;
    padding: 0;
    background: transparent;
    box-shadow: none;
  }
  .fir {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transform-origin: 50% 96%;
  }
  .fir > svg:not(.fir-star) {
    position: absolute;
    transform-origin: center 80%;
  }
  .fir::before {
    content: "";
    position: absolute;
    inset: 77% 46% 3.5%;
    background: linear-gradient(90deg,#4d291d,#995635,#47261d);
    clip-path: polygon(0 0, 100% 0, 100% 94%, 87% 92%, 74% 91%, 60% 92%, 39% 95%, 22% 96%, 10% 95%, 0 93%);
  }
  svg.fir-star {
    position: absolute;
    left: 50%;
    translate: -50% 0;
    width: 18%;
    height: 17%;
    top: .8%;
    filter: drop-shadow(0 0 9px #ffd563b3);
  }
  .fir::after {
    content: "";
    position: absolute;
    z-index: -1;
    inset: 93% 21% 1%;
    background: radial-gradient(ellipse 50% 48% at 50% 42%, #659eb878, transparent);
  }
  && > button.placed-block {
    transition: none;
    filter: drop-shadow(0 3px 3px #001e1ecc);
  }
  .knot {
    position: absolute;
    width: clamp(30px, 6vw, 40px);
    height: 22px;
    top: calc(-10px - var(--cord));
    left: var(--hook);
    translate: -50% 0;
    z-index: 1;
    overflow: visible;
  }
  .pendant {
    position: relative;
    display: block;
    transform-origin: var(--hook) calc(0px - var(--cord));
  }
  .pendant::before {
    content: "";
    position: absolute;
    bottom: calc(100% - 1px);
    left: calc(var(--hook) - 1px);
    width: 2px;
    height: calc(var(--cord) + 1px);
    background: repeating-linear-gradient(40deg,#ffed9f 0 3px,#dc902d 3px 5px);
  }
  .pendant::after {
    content: "";
    position: absolute;
    bottom: calc(100% - 1px);
    left: calc(var(--hook) - 4px);
    width: 8px;
    height: 5px;
    border-radius: 3px 3px 0 0;
    background: linear-gradient(90deg,#de9221,#fff8ab,#e69c29);
  }
  @media (prefers-reduced-motion: no-preference) {
    .fir { animation: ${rise} .75s cubic-bezier(.23,.7,.26,1) both; }
    .fir > svg:not(.fir-star) { animation: ${grow} .35s ease-out both; }
    svg.fir-star { animation: ${grow} .3s .6s ease-out both; }
    &[data-intro] > button:not(:focus-visible) {
      --delay: calc(.82s + var(--order) * .18s);
    }
    > button:not([data-preview]) .knot { animation: ${grow} .16s var(--delay, 0s) ease-out both; }
    > button:not([data-preview]) .pendant {
      animation: ${hang} .6s calc(var(--delay, 0s) + .07s) ease-out both;
    }
  }
  @media (max-width: 680px) {
    &&.builder-space { inset-inline: 8px; }
  }
`;

export function BranchKnot() {
  return (
    <svg className="knot" aria-hidden viewBox="0 0 38 22">
      <path d="M16 10Q13 1 19 2Q25 2 22 10M19 10L13 18M19 10L25 18" fill="none" stroke="#ffdc71" strokeWidth="2.4"/>
      <path d="M19 10Q6 0 9 12Q10 16 19 10Q32 0 29 12Q28 16 19 10" fill="#ea3045" stroke="#ff7c69" strokeWidth="1.3"/>
      <circle cx="19" cy="10" r="3.1" fill="#ffda64"/>
    </svg>
  );
}

export function ChristmasTree() {
  return (
    <>
      <div className="fir" aria-hidden>
        {Array.from({length: 5}, (_, tier) => <FirTier key={tier} tier={tier}/>)}
        <svg className="fir-star" viewBox="0 0 100 100">
          <path d="M50 4 63 34 96 38 71 60 78 94 50 77 22 94 29 60 4 38 37 34Z" fill="#ffcb43" stroke="#fff3b6" strokeWidth="4"/>
          <path d="M50 4 50 52 37 34 4 38 50 52 22 94 29 60 50 52 78 94 71 60 50 52 96 38 63 34 50 52Z" fill="#fff5b5"/>
        </svg>
      </div>
    </>
  );
}

