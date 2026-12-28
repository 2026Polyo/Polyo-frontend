import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";
import { type CSSProperties, useEffect, useState } from "react";
import { useReducedMotion } from "../hooks/useReducedMotion";

const frameImages = import.meta.glob<string>(
  "../asset/theme/christmas/santa-rudolph-frames/frame-*.png",
  { eager: true, import: "default", query: "?url" },
);
const frames = Object.keys(frameImages).sort().map((path) => frameImages[path]);

const FLIGHT_DURATION = 6000;
const FRAME_DURATION = 1000 / 12;
const CYCLE_DURATION = FRAME_DURATION * frames.length;

const flyRight = keyframes`
  from { transform: translate3d(-100%, 0, 0); }
  to { transform: translate3d(100vw, -3vh, 0); }
`;

const flyLeft = keyframes`
  from { transform: translate3d(100vw, 0, 0); }
  to { transform: translate3d(-100%, -3vh, 0); }
`;

const advanceFrames = keyframes`
  to { transform: translateY(-100%); }
`;

const Sky = styled.div`
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;

  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const Sleigh = styled.div`
  position: absolute;
  left: 0;
  --sleigh-width: clamp(204px, 37.5vw, 450px);
  --sleigh-height: calc(var(--sleigh-width) * 256 / 548);
  width: var(--sleigh-width);
  top: calc(3vh + max(0px, 94% - var(--sleigh-height)) * var(--flight-position));
  visibility: hidden;

  &[data-direction] {
    visibility: visible;
  }

  &[data-direction="right"] {
    animation: ${flyRight} ${FLIGHT_DURATION}ms linear both;
  }

  &[data-direction="left"] {
    animation: ${flyLeft} ${FLIGHT_DURATION}ms linear both;
  }
`;

const FrameWindow = styled.div`
  aspect-ratio: 548 / 256;
  overflow: hidden;

  [data-direction="left"] & {
    transform: scaleX(-1);
  }
`;

const FrameStrip = styled.div`
  img {
    display: block;
    width: 100%;
    aspect-ratio: 548 / 256;
    filter: brightness(0);
    opacity: 0.45;
  }

  [data-direction] & {
    animation: ${advanceFrames} ${CYCLE_DURATION}ms steps(${frames.length}, end) infinite;
  }
`;

export function SantaSleigh({ className }: { className?: string }) {
  const reducedMotion = useReducedMotion();
  const [flight, setFlight] = useState<{
    position: number;
    direction: "left" | "right";
  } | null>(null);

  useEffect(() => {
    if (reducedMotion) return;

    let timer: number;
    let nextDirection: "left" | "right" | null = null;
    function scheduleFlight(minDelay: number, maxDelay: number) {
      const delay = minDelay + Math.random() * (maxDelay - minDelay);
      timer = window.setTimeout(() => {
        const direction = nextDirection ?? (Math.random() < 0.5 ? "left" : "right");
        nextDirection = nextDirection === null ? (direction === "left" ? "right" : "left") : null;
        setFlight({ position: Math.random(), direction });
        timer = window.setTimeout(() => {
          setFlight(null);
          scheduleFlight(5000, 10000);
        }, FLIGHT_DURATION);
      }, delay);
    }

    scheduleFlight(1000, 3000);
    return () => {
      window.clearTimeout(timer);
      setFlight(null);
    };
  }, [reducedMotion]);

  if (reducedMotion) return null;

  return (
    <Sky className={className} aria-hidden="true">
      <Sleigh
        data-direction={flight?.direction}
        style={{ "--flight-position": flight?.position ?? 0 } as CSSProperties}
      >
        <FrameWindow>
          <FrameStrip>
            {frames.map((frame) => (
              <img key={frame} src={frame} alt="" draggable={false} />
            ))}
          </FrameStrip>
        </FrameWindow>
      </Sleigh>
    </Sky>
  );
}
