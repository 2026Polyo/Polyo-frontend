import { type CSSProperties } from "react";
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

export const branchCount = branches.length;

export function branchPosition(index: number, width: number, height: number) {
  const [tier, x, y] = branches[index];
  const branch = tierGeometry(tier);
  const knotX = width * (.5 + (x / 400 - .5) * branch.width / 100);
  const knotY = height * (branch.top + branch.height * y / 180) / 480;
  const cord = Math.min(21, height * .035);
  return { x: knotX, y: knotY + cord, cord };
}

export function ornament(piece: PieceInstance, index: number, width: number, height: number) {
  const anchor = branchPosition(index, width, height);
  const { rows, cols } = pieceBounds(piece);
  const topRow = Math.min(...piece.cells.map(([row]) => row));
  const topCells = piece.cells.filter(([row]) => row === topRow);
  const [, column] = topCells.reduce((best, cell) =>
    Math.abs(cell[1] + .5 - cols/2) < Math.abs(best[1] + .5 - cols/2) ? cell : best);
  const hook = column + .5;
  const reach = Math.max(hook, cols - hook);
  const step = Math.max(4, Math.min(23, width * .077 / reach, height * .103 / rows));
  const offset = hook * step - 1;
  return { left: anchor.x - offset, top: anchor.y, step, hook: offset, cord: anchor.cord };
}

const grow = keyframes`
  0% { opacity: 0; transform: translateY(25%) scale(.14,.03); }
  30% { opacity: 1; }
  78% { transform: translateY(-2%) scale(1.035,1.06); }
  100% { transform: none; }
`;
const slam = keyframes`
  0% { transform: translateY(-110dvh); animation-timing-function: cubic-bezier(.54,0,.9,.5); }
  50% { transform: none; }
  57% { transform: scale(1.08,.85); }
  71% { transform: scale(.97,1.045); }
  84% { transform: scale(1.02,.98); }
  100% { transform: none; }
`;
const scatter = keyframes`
  0% { transform: translate(0,0); opacity: 0; }
  6% { opacity: 1; }
  44% { transform: translate(calc(var(--dx) * .63),var(--dy)); opacity: 1; animation-timing-function: ease-in; }
  100% { transform: translate(var(--dx),14px) scale(.38); opacity: 0; }
`;
const billow = keyframes`
  0% { transform: scale(.12); opacity: 0; }
  22% { opacity: .94; }
  100% { transform: translate(var(--dx),var(--dy)) scale(2); opacity: 0; }
`;

const cloudCount = 16;
const impact = Array.from({ length: 84 }, (_, i) => {
  const dust = i < cloudCount;
  const spread = (i * 37 % 89) / 89;
  const lift = (i * 19 % 53) / 53;
  return {
    "--dx": (i % 2 ? 1 : -1) * (16 + spread * (dust ? 35 : 54)) + "cqw",
    "--dy": `max(-36dvh, -${dust ? 4 + lift * 10 : 9 + lift * 34}cqw)`,
    width: (dust ? 17 + spread * 13 : .7 + spread ** 2 * 2.5) + "cqw",
    animationDelay: 420 + i % 7 * 10 + "ms",
    animationDuration: 620 + lift * 260 + "ms",
  } as CSSProperties;
});
const hang = keyframes`
  0% { transform: scaleY(.08) rotate(-6deg); opacity: 0; }
  28% { transform: scaleY(1.06) rotate(7deg); opacity: 1; }
  49% { transform: translateY(-2px) rotate(-9deg); }
  69% { transform: rotate(5deg); }
  85% { transform: rotate(-2deg); }
  100% { transform: none; }
`;

export const WinterDeck = styled.main`
  isolation: isolate;
  && {
    --tree-top: 150px;
    --tree-bottom: 32px;
  }
  @media (max-width: 680px) {
    && {
      --tree-top: 142px;
      --tree-bottom: min(36dvh, 254px);
    }
  }
  .builder-body { z-index: 1; }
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
    container-type: inline-size;
    display: block;
    overflow: visible;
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
  .placed-block[data-clearing] :is(.knot, .pendant) {
    visibility: hidden;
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
  .impact {
    position: absolute;
    pointer-events: none;
    left: 50%;
    top: 95%;
    translate: -50% -50%;
    aspect-ratio: 1;
    opacity: 0;
    background: white;
    border-radius: 50%;
  }
  .impact.dust {
    aspect-ratio: 1.7;
    background: radial-gradient(ellipse, #fff, #d7f4ffb3 38%, #fff2dc55 54%, transparent 71%);
  }
  .impact:not(.dust) {
    border-radius: 0;
    clip-path: polygon(0 45%, 24% 34%, 31% 4%, 60% 19%, 88% 11%, 80% 42%, 100% 67%, 67% 77%, 48% 98%, 23% 75%, 5% 81%);
  }
  .branch-target {
    position: absolute;
    translate: -50% -50%;
    display: grid;
    place-items: center;
    width: clamp(32px, 10cqw, 48px);
    aspect-ratio: 1;
    padding: 0;
    border: 1.5px solid #fff6cdcf;
    border-radius: 50%;
    background: linear-gradient(150deg, #ffffff3b, #04373045);
    box-shadow: inset 0 1px 4px #fff5, 0 2px 5px #00302342;
    color: #fffbe7;
    svg { display: block; width: 56%; height: 56%; stroke-width: 2.4; }
    cursor: pointer;
    z-index: 3;
  }
  .branch-target:is([data-nearest], :focus-visible, :hover) {
    background: #ffcd523f;
    border-color: #fff5af;
    box-shadow: inset 0 0 10px #ffe17280, 0 0 12px #ffe58db3;
    scale: 1.1;
  }
  @media (prefers-reduced-motion: no-preference) {
    &[data-intro] .fir { animation: ${slam} .84s ease-out both; }
    &[data-intro] > .placed-block { animation: ${grow} .28s .84s ease-out both; }
    .impact { animation: ${scatter} .67s ease-out both; }
    .impact.dust { animation: ${billow} .85s ease-out both; }
    > button[data-new] .knot { animation: ${grow} .16s ease-out both; }
    > button[data-new] .pendant { animation: ${hang} .6s .07s ease-out both; }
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

export function ChristmasTree({ intro }: { intro: boolean }) {
  return (
    <>
      <div className="fir" aria-hidden>
        {Array.from({length: 5}, (_, tier) => <FirTier key={tier} tier={tier}/>)}
        <svg className="fir-star" viewBox="0 0 100 100">
          <path d="M50 4 63 34 96 38 71 60 78 94 50 77 22 94 29 60 4 38 37 34Z" fill="#ffcb43" stroke="#fff3b6" strokeWidth="4"/>
          <path d="M50 4 50 52 37 34 4 38 50 52 22 94 29 60 50 52 78 94 71 60 50 52 96 38 63 34 50 52Z" fill="#fff5b5"/>
        </svg>
      </div>
      {intro && impact.map((style, i) => (
        <i key={i} aria-hidden className={i < cloudCount ? "impact dust" : "impact"} style={style} />
      ))}
    </>
  );
}
