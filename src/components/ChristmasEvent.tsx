import { Snowfall } from "./Snowfall";
import { useEffect, useId, useRef, useState } from "react";
import { Gift } from "lucide-react";
import type { CSSProperties } from "react";
import { Global, keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import type { ShopAccountState } from "../hooks/shop";

const twinkle = keyframes`
  from { opacity: .68; }
  to { opacity: 1; }
`;
const arrive = keyframes`
  0% { opacity: 0; transform: translateY(6px) scale(.6); }
  60% { transform: translateY(-2px) scale(1.06); }
  100% { opacity: 1; transform: none; }
`;
const Badge = styled.span`
  display: flex;
  position: absolute;
  bottom: 97%;
  left: 50%;
  translate: -50% 0;
  width: max-content;
  transform-origin: bottom center;
  gap: 1cqw;
  align-items: center;
  color: #fff8d5;
  background: linear-gradient(#f94551,#c41b36);
  border: 2px solid #ffe694;
  border-radius: 30px;
  padding: .58cqw 1.7cqw;
  box-shadow: 0 3px #8c2439;
  font-size: max(11px,2.6cqw);
  svg { color: #ffe389; }
  &::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 100%;
    translate: -50% 0;
    border: .95cqw solid transparent;
    border-top-color: #ffe694;
  }
  @media (prefers-reduced-motion: no-preference) {
    animation: ${arrive} .45s ease-out;
    svg { animation: ${twinkle} .8s ease-in-out infinite alternate; }
  }
`;

export function GiftBadge() {
  return <Badge data-snow-exclude><Gift aria-hidden />선물이 있어요!!</Badge>;
}

const Garland = styled.div`
  position: fixed;
  inset: 0 0 auto;
  display: flex;
  pointer-events: none;
  height: min(15vw, 9dvh, 90px);
  svg { flex: 1; min-width: 0; height: 100%; overflow: visible; }
  svg + svg { display: none; }
  @media (min-width: 760px) {
    svg:nth-of-type(2) { display: block; }
  }
  @media (min-width: 1420px) {
    svg:last-child { display: block; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .glow { animation: ${twinkle} 1.6s ease-in-out infinite alternate; }
  }
`;

// Each span shares its endpoints with the next. Sample the same quadratic for the bulbs.
const strands = [
  [[0, 4, 242, 14, 74], [242, 14, 600, 4, 103]],
  [[0, 4, 329, 8, 96], [329, 8, 600, 4, 65]],
  [[0, 4, 213, 16, 62], [213, 16, 600, 4, 110]],
];
const bulbs = ["#ff5564", "#ffcf51", "#55ffbf", "#fff1b2", "#ff9251"];

export function ChristmasLights() {
  const id = useId();
  return (
    <Garland aria-hidden>
      {strands.map((spans, section) => (
        <svg key={section} viewBox="0 0 600 90" preserveAspectRatio="none">
          <defs>
            {bulbs.map((color, i) => (
              <radialGradient key={color} id={`${id}-${section}-${i}`}>
                <stop stopColor={color} stopOpacity=".98" />
                <stop offset=".32" stopColor={color} stopOpacity=".42" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </radialGradient>
            ))}
          </defs>
          {spans.map(([x, y, end, tip, sag], span) => {
            const count = Math.round((end - x) / 33);
            return (
              <g key={span}>
                <path d={`M${x} ${y} Q${(x + end) / 2} ${sag} ${end} ${tip}`}
                  stroke="#32605b" strokeWidth="3" strokeLinecap="round" fill="none" />
                {Array.from({ length: count }, (_, i) => {
                  const n = i + span * 13 + section * 29;
                  const t = (i + .5 + .19 * Math.sin(n * 2.3)) / count;
                  const px = x + (end - x) * t;
                  const py = y * (1-t)**2 + 2 * sag * t * (1-t) + tip * t**2;
                  const tilt = (t - .5) * 28 + 13 * Math.sin(n * 4.4);
                  const hue = (n + Math.floor(n / 7)) % bulbs.length;
                  return (
                    <g key={i} transform={`translate(${px} ${py}) rotate(${tilt})`}>
                      <rect x="-4" y="-1" width="8" height="10" rx="2" fill="#143932" />
                      <circle className="glow" cy="15" r="33" fill={`url(#${id}-${section}-${hue})`}
                        style={{ animationDelay: `-${n * .71}s` }} />
                      <ellipse cy="15" rx="6" ry="9" fill={bulbs[hue]} />
                      <ellipse cy="14" rx="3" ry="6" fill="#fffde0" />
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      ))}
    </Garland>
  );
}

const windUp = keyframes`
  0% { transform: translateY(-22px) scale(.82); }
  19% { transform: scale(1.09,.91); }
  34% { transform: rotate(-6deg); }
  45% { transform: rotate(5deg); }
  57% { transform: scale(1.14,.78); }
  71% { transform: scale(.94,1.13); }
  84% { transform: scale(1.04,.96); }
  100% { transform: none; }
`;
const unwrap = keyframes`
  0% { transform: none; opacity: 1; }
  55% { transform: translate(-52px,-129px) rotate(-32deg); opacity: 1; }
  100% { transform: translate(-116px,-80px) rotate(-72deg); opacity: 0; }
`;
const reveal = keyframes`
  0% { opacity: 0; transform: translateY(46px) scale(.12) rotate(-22deg); }
  52% { opacity: 1; transform: translateY(-14px) scale(1.14) rotate(5deg); }
  76% { transform: translateY(4px) scale(.96) rotate(-3deg); }
  100% { transform: none; }
`;
const flare = keyframes`
  from { opacity: 0; transform: scale(.15); }
  26% { opacity: 1; }
  to { opacity: 0; transform: scale(1.32); }
`;
const scatter = keyframes`
  0% { opacity: 0; transform: translate(0,0) scale(.2); }
  16% { opacity: 1; }
  55% { opacity: 1; transform: translate(var(--x),var(--y)) rotate(120deg); }
  100% { opacity: 0; transform: translate(calc(var(--x)*1.2),calc(var(--y) + 48px)) rotate(230deg) scale(.3); }
`;
const sparks = Array.from({length: 24}, (_, i) => {
  const angle = (i + .5) * Math.PI / 24;
  const radius = 74 + (i * 37) % 53;
  return {
    "--x": `${Math.cos(angle) * radius}px`,
    "--y": `${-Math.sin(angle) * radius - 14}px`,
    width: 6 + (i * 7) % 10,
    background: ["#fff6c4", "#ffcb49", "#ff7381", "#82ffcf"][i % 4],
    animationDelay: `${560 + (i * 49) % 180}ms`,
  } as CSSProperties;
});

function GiftTree() {
  return (
    <svg className="tree" viewBox="0 0 100 108">
      <path fill="#ffcc72" d="M44 85h12v21H44z"/>
      <g stroke="#fff2b9" strokeWidth="3" strokeLinejoin="round">
        <path fill="#0c7754" d="M50 33 7 89Q50 102 93 89Z"/>
        <path fill="#16a26b" d="M50 21 17 66Q50 78 83 66Z"/>
        <path fill="#36c88d" d="M50 12 26 44Q50 54 74 44Z"/>
      </g>
      <path fill="#ffda53" stroke="#fff7bf" strokeWidth="2" d="m50 1 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"/>
      <g fill="#ff5366" stroke="#fff9dc" strokeWidth="1.5">
        <circle cx="45" cy="39" r="4"/><circle cx="61" cy="57" r="4"/>
        <circle cx="38" cy="80" r="5"/><circle cx="72" cy="84" r="4"/>
      </g>
      <g fill="#ffe27d">
        <circle cx="35" cy="58" r="4"/><circle cx="55" cy="86" r="4"/>
      </g>
    </svg>
  );
}
const Present = styled.dialog`
  position: fixed;
  inset: 0;
  margin: auto;
  width: min(90vw, 340px);
  padding: 32px 18px;
  overflow: visible;
  background: radial-gradient(ellipse at 50% 33%, #20947b, #08483d 73%);
  border: 3px solid #ffe1a0;
  color: ivory;
  border-radius: 30px;
  box-shadow: inset 0 0 0 5px #ffffff16, 0 24px 70px #05233977;
  text-align: center;
  &::backdrop { background: #051a35aa; }
  h2 { font-size: 23px; margin: 14px 0 8px; }
  && p { color: #ffffea; margin: 8px 0; font-size: 14px; }
  button { margin-top: 14px; min-width: 132px; }
  .box {
    margin: 102px auto 0;
    transform-origin: center bottom;
    width: 116px;
    height: 78px;
    position: relative;
    border-radius: 5px 5px 13px 13px;
    background: linear-gradient(90deg,#da223e 40%,#ffd356 40% 60%,#ed3950 60%);
    box-shadow: inset 0 -6px #97233666,0 12px 14px #042e3966;
  }
  .lid {
    position: absolute;
    inset: -9px -7px auto;
    height: 27px;
    border-radius: 7px;
    background: linear-gradient(90deg,#ff5161 41%,#ffdf73 41% 59%,#ff5161 59%);
    box-shadow: 0 5px #84153055;
  }
  .lid::before, .lid::after {
    content: "";
    position: absolute;
    bottom: 100%;
    width: 32px;
    height: 25px;
    border: 7px solid #ffd15e;
    border-radius: 50% 55% 0 55%;
    right: 50%;
    transform: rotate(14deg);
  }
  .lid::after { left: 50%; transform: scaleX(-1) rotate(14deg); }
  .tree {
    position: absolute;
    width: 100px;
    bottom: 100%;
    left: 8px;
    filter: drop-shadow(0 0 12px #fff59199);
    opacity: 0;
  }
  .box::before {
    content: "";
    position: absolute;
    inset: -7px 0 auto;
    height: 14px;
    border-radius: 50%;
    background: #fff8bb;
    box-shadow: 0 0 18px 6px #ffcc54;
  }
  .box::after {
    content: "";
    position: absolute;
    inset: -133px auto auto -40px;
    width: 196px;
    height: 196px;
    border-radius: 50%;
    opacity: 0;
    background: radial-gradient(#fffed3, #ffd35380 30%, transparent 68%);
    box-shadow: inset 0 0 5px #ffec99;
    pointer-events: none;
  }
  .spark {
    position: absolute;
    top: 0;
    left: 48%;
    aspect-ratio: 1;
    opacity: 0;
    pointer-events: none;
    clip-path: polygon(50% 0,64% 36%,100% 50%,64% 64%,50% 100%,36% 64%,0 50%,36% 36%);
  }
  .spark:nth-of-type(3n) { clip-path: none; border-radius: 2px; }
  &[data-open="true"] {
    .lid { opacity: 0; }
    .tree { opacity: 1; }
  }
  @media (prefers-reduced-motion: no-preference) {
    &[data-open="true"] {
      .box { animation: ${windUp} .96s ease-in-out both; }
      .lid { animation: ${unwrap} .65s .55s both; }
      .box::after { animation: ${flare} .72s .56s both; }
      .spark { animation: ${scatter} 1.1s ease-out both; }
      .tree { animation: ${reveal} .85s .65s both; }
      h2 { animation: ${arrive} .4s 1.05s both; }
    }
  }
`;

export function ChristmasGift({wallet, onOpened}: {
  wallet: ShopAccountState;
  onOpened: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  const [phase, setPhase] = useState<"idle" | "waiting" | "opened" | "failed">("idle");

  async function claim() {
    started.current = true;
    setPhase("waiting");
    const success = await wallet.equip("theme_christmas");
    if (success) onOpened();
    setPhase(success ? "opened" : "failed");
  }

  useEffect(() => {
    if (!wallet.account?.christmasGiftReady || wallet.pending || started.current) return;
    dialog.current?.showModal();
    void claim();
  });

  return (
    <Present ref={dialog} data-open={phase === "opened"} aria-labelledby="gift-title"
      onCancel={event => { if (phase === "waiting") event.preventDefault(); }}>
      <div className="box" aria-hidden>
        <GiftTree />
        {phase === "opened" && sparks.map((style, index) => (
          <i className="spark" key={index} style={style} />
        ))}
        <span className="lid" />
      </div>
      <h2 id="gift-title">{phase === "opened" ? "메리 크리스마스!" : "3판 달성 선물"}</h2>
      {phase === "opened" ? (
        <button className="menu-button menu-primary" onClick={() => dialog.current?.close()}>확인</button>
      ) : phase === "failed" ? (
        <><p role="alert">선물을 열지 못했어요.</p>
          <button className="menu-button" onClick={() => void claim()}>다시 시도</button>
          <button className="menu-button" onClick={() => dialog.current?.close()}>나중에</button></>
      ) : <p>선물을 열고 있어요…</p>}
    </Present>
  );
}

export function ChristmasStyles() {
  return <><Snowfall /><Global styles={{
    'main:is(.menu-scene, .play-shell)[data-game-theme="theme_christmas"]': {
      background: "radial-gradient(ellipse at 50% 46%, #d53932, transparent 76%), linear-gradient(#680e1c, #a51b24 36%, #881423)",
    },
    '.start-shell[data-game-theme="theme_christmas"] :is(.start-profile,.start-logout)': {
      position: "fixed", top: "min(15vw, 9dvh, 90px)",
    },
    '@media (orientation: landscape)': {
      '.start-shell[data-game-theme="theme_christmas"] :is(.start-side-left-top,.start-side-right-top)': {
        top: "22%",
      },
    },
    '@media (max-width: 680px)': {
      '.deck-screen[data-game-theme="theme_christmas"] .builder-body .builder-library': {
        width: "auto", left: 10, bottom: 14, height: "min(32dvh, 225px)",
      },
      '.deck-screen[data-game-theme="theme_christmas"] .builder-palette': { gridTemplateColumns: "repeat(4, minmax(0,1fr))" },
      '.deck-screen[data-game-theme="theme_christmas"] .builder-hint': { display: "none" },
    },
    '.board[data-game-theme="theme_christmas"]': {
      background: "linear-gradient(145deg,#0f574d,#092d36)",
      border: "3px solid #ffdfa3", boxShadow: "0 5px 0 #98263c, 0 10px 24px #03222940",
    },
    '.mini-grid[data-game-theme="theme_christmas"] .mini-cell[data-filled="true"], .board[data-game-theme="theme_christmas"] .board-cell[data-filled="true"]:not(.special), .shop-preview-christmas .shop-preview-filled': {
      backgroundImage: "linear-gradient(135deg, #fff3 25%, transparent 25% 50%, #fff3 50% 75%, transparent 75%)",
      backgroundSize: "16px 16px", boxShadow: "inset 0 3px #ffffffb5, inset 0 -3px #47202338",
      borderRadius: "19%",
    },
    '.mini-grid[data-game-theme="theme_christmas"] .mini-cell[data-filled="true"]:not([data-special]), .board[data-game-theme="theme_christmas"] .board-cell[data-filled="true"]:not(.special)': {
      backgroundColor: "var(--theme-tile-color)",
    },
    '.shop-preview.shop-preview-christmas': { background: "#ffefce" },
    '.shop-preview-christmas .shop-preview-board': { background: "#0c4c43" },
  }}/></>;
}
