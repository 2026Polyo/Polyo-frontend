import styled from "@emotion/styled";
import { keyframes } from "@emotion/react";

const pop = keyframes`
  0% { transform: none; }
  9% { transform: rotate(-7deg); }
  17% { transform: rotate(6deg); }
  25% { transform: translateY(7%) scale(1.08,.87); }
  37% { transform: translateY(-8%) scale(1.26); }
  51% { transform: scale(1.09); }
  66% { transform: scale(1.15); opacity: 1; }
  100% { transform: translateY(-58%) scale(.55) rotate(9deg); opacity: 0; }
`;
const lift = keyframes`
  0%, 25% { transform: none; }
  37% { transform: translateY(-4px) rotate(-48deg); }
  49% { transform: rotate(-29deg); }
  61%, 100% { transform: rotate(-36deg); }
`;

const ripple = keyframes`
  from { transform: scale(.32); opacity: 0; }
  24% { opacity: 1; }
  to { transform: scale(1.45); opacity: 0; }
`;

export const Carousel = styled.section`
  text-align: center;
  h3 { margin: 4px 0; font-size: clamp(21px, 4cqw, 28px); font-weight: 950; }
  > [role="img"] {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 10px;
    span {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #aecce6;
      transition: background-color .18s, transform .18s;
    }
    span[data-current="true"] {
      background: #2176d4;
      transform: scale(1.3);
    }
    @media (prefers-reduced-motion: reduce) {
      span { transition: none; }
    }
  }
  .shop-purchase {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: min(90%, 268px);
    margin: 16px auto 6px;
    min-height: 50px;
    font-size: 17px;
  }
`;

export const Track = styled.div`
  --tile: min(62%, 314px, max(205px, 39dvh));
  display: grid;
  place-items: center;
  grid-template-columns: 100%;
  padding: 12px 0 22px;
  overflow: hidden;
  isolation: isolate;
  user-select: none;
  touch-action: pan-y pinch-zoom;
  background: radial-gradient(ellipse closest-side, #94cdfb7a, transparent);
  /* Keep the carousel layout transform when global button states change. */
  > button { grid-area: 1 / 1; cursor: pointer; }
  > button,
  > button:not(:disabled):is(:hover, :active) {
    transform: var(--carousel-position, none);
  }
  > button[data-side] { cursor: grab; }
  &:active > button[data-side] { cursor: grabbing; }
`;

export const Padlock = styled.svg`
  position: absolute;
  overflow: visible;
  pointer-events: none;
  z-index: 1;
  width: 23%;
  inset: 0;
  margin: auto;
  filter: drop-shadow(0 3px 2px #101e38a6);
  path:first-of-type { transform-origin: 17px 34px; }
`;

export const EventBadge = styled.span`
  position: absolute;
  top: -7px;
  left: -5px;
  padding: 5px 10px;
  border: 2px solid #ffe293;
  border-radius: 12px 12px 12px 3px;
  background: linear-gradient(#e23b46, #ac1934);
  color: #fff9e6;
  box-shadow: 0 2px 0 #88132b, 0 4px 7px #31101c38;
  font-size: clamp(11px, 2cqw, 14px);
  line-height: 1.2;
  font-weight: 900;
  white-space: nowrap;
  pointer-events: none;
`;

export const Slide = styled.button`
  position: relative;
  width: var(--tile);
  border: 3px solid white;
  padding: 0;
  border-radius: 9%;
  background: white;
  box-shadow: 0 5px 0 #87b9e6, 0 10px 16px #19477b30;
  transition: none;
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    z-index: 2;
    background: rgb(235 246 255 / var(--veil, 0));
  }
  .shop-preview {
    padding: 5%;
    border-radius: inherit;
    transition: filter .5s ease;
  }
  .shop-preview .shop-preview-board { width: 100%; }
  &[data-locked="true"] .shop-preview { filter: grayscale(.82) brightness(.72); }
  &[data-opening="true"] {
    .shop-preview { transition: filter .58s ease-out .38s; }
    &::after {
      content: "";
      position: absolute;
      pointer-events: none;
      inset: 0;
      margin: auto;
      width: 55%;
      height: auto;
      max-height: 55%;
      aspect-ratio: 1;
      border-radius: 50%;
      border: 3px solid #fff9d3;
      box-shadow: 0 0 15px #ffda63, inset 0 0 24px #ffdf78;
      animation: ${ripple} .62s ease-out .31s both;
    }
    > svg:last-child {
      animation: ${pop} 1.2s ease both;
      path:first-of-type { animation: ${lift} 1.2s ease both; }
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &, &[data-opening] .shop-preview { transition: none; }
    &[data-opening="true"] > svg, &[data-opening="true"]::after { display: none; }
  }
`;
