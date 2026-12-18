import { memo, useId } from "react";

const colors = ["#08735c", "#098766", "#0d9770", "#16a77a", "#26b98a"];
const bough = "M200 5 C178 8 132 83 25 117 Q5 125 22 138 Q52 158 96 144 Q142 173 200 153 Q258 173 304 144 Q348 158 378 138 Q395 125 375 117 C268 83 222 8 200 5Z";
const snow = "M17 124 Q49 148 97 134 Q146 160 200 143 Q254 160 303 134 Q351 148 383 124 Q391 137 373 145 Q341 159 304 149 Q256 176 200 158 Q144 176 96 149 Q59 159 27 145 Q9 137 17 124Z";

export function tierGeometry(tier: number) {
  const width = 100 - tier * 17;
  const height = 200 - tier * 18;
  return { width, height, top: 441 - tier * 75 - height * .9 };
}

export const FirTier = memo(function FirTier({ tier }: { tier: number }) {
  const gradient = useId();
  const { width, height, top } = tierGeometry(tier);
  const lights = 10 - tier * 2;
  return (
    <svg viewBox="0 0 400 180" preserveAspectRatio="none"
      style={{
        left: (100 - width) / 2 + "%",
        width: width + "%",
        height: height / 4.8 + "%",
        top: top / 4.8 + "%",
        animationDelay: tier * 100 + "ms",
      }}>
      <defs>
        <linearGradient id={gradient} x2="0" y2="1">
          <stop stopColor="#074638" />
          <stop offset=".8" stopColor={colors[tier]} />
          <stop offset="1" stopColor="#09664f" />
        </linearGradient>
      </defs>
      <path d={bough} fill="#063d37" transform="translate(0 7)" />
      <path d={bough} fill={`url(#${gradient})`} />
      <path d={snow} fill="#c2e9f3" />
      <path d={snow} fill="#f5ffff" transform="translate(0 -4)" />
      {Array.from({ length: lights }, (_, index) => {
        const x = (index + .5) / lights;
        const y = 115 + 16 * Math.sin(Math.PI * x);
        const color = ["#ffe272", "#ff7667", "#fff8cc"][(tier + index) % 3];
        return (
          <g key={index} transform={`translate(${36 + x * 328} ${y}) scale(${100/width} ${180/height})`}>
            <circle r="9" fill={color} opacity=".17" />
            <circle r="4.5" fill={color} />
            <circle r="1.6" cx="-1" cy="-1.5" fill="white" />
          </g>
        );
      })}
    </svg>
  );
});
