import { useEffect, useRef } from "react";
import styled from "@emotion/styled";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { drawDrift, flatTop, shedSnow, type Powder } from "./snowDrift";

const Layer = styled.canvas`
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 10000;
  display: none;
  body:has(main[data-game-theme="theme_christmas"]) & { display: block; }
`;

const surfaces = [
  "button:not(.placed-block,.branch-target,.start-logo-button,.board-cell)",
  "select", "input:not([type=hidden])", "[role=button]", "[role=tab]",
  ".start-games", ".start-utilities", ".builder-library", ".shop-products", ".shop-wallet",
  ".ranking-card", ".multiplayer-panel", ".vs-player", ".practice-controls", ".practice-palette",
  ".board-surface", ".piece-tray", ".augment-panel", ".profile-panel", ".deck-panel",
  ".game-settings-menu", ".start-dialog", ".block-reward-panel", ".augment-choice-panel",
  ".reroll-panel", ".game-over", ".room-form",
].join(",");

function weather(canvas: HTMLCanvasElement, reduced: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const flakes = Array.from({ length: 520 }, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random() ** 2,
    phase: Math.random() * Math.PI * 2,
  }));
  const deposits = new WeakMap<Element, { start: number; seed: number }>();
  const powder: Powder[] = [];
  let frame = 0, previous = 0, lastScan = -Infinity, total = 0;
  let storm = 22 + Math.random() * 22;
  let width = 0, height = 0;
  let scene: Element | null = null;
  let badges: Element[] = [];
  const banks = document.createElement("canvas");
  const surface = banks.getContext("2d");
  if (!surface) return;
  let board: DOMRect | undefined;

  function disturb(event: MouseEvent) {
    if (reduced || !(event.target instanceof Element)) return;
    const el = event.target.closest(surfaces);
    if (!el) return;
    const deposit = deposits.get(el);
    if (!deposit) return;
    const amount = Math.min(1, (total - deposit.start) / 16);
    deposit.start = total;
    lastScan = -Infinity;
    if (amount > .01) shedSnow(powder, flatTop(el, el.getBoundingClientRect()), amount);
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - previous < (reduced ? 125 : 30)) return;
    const dt = Math.min(.075, (now - previous) / 1000);
    previous = now;
    const context = ctx!;
    context.clearRect(0, 0, width, height);
    if (now - lastScan > 100) {
      lastScan = now;
      const next = document.querySelector('main[data-game-theme="theme_christmas"]');
      if (next !== scene) {
        scene = next;
        total = 0;
      }
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]');
      const targets = Array.from((dialog ?? scene)?.querySelectorAll(surfaces) ?? []);
      badges = Array.from(document.querySelectorAll("[data-snow-exclude], .builder-check"));
      if (dialog?.matches(surfaces)) targets.push(dialog);
      board = scene?.querySelector(".board-surface")?.getBoundingClientRect();
      surface!.clearRect(0, 0, width, height);
      for (const el of targets) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 23 || rect.height < 22 || rect.top < 0 || rect.top > height ||
            rect.right < 0 || rect.left > width) continue;
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 6);
        if (!hit || !el.contains(hit)) continue;
        let deposit = deposits.get(el);
        if (!deposit) {
          deposit = { start: total, seed: Math.random() * 100 };
          deposits.set(el, deposit);
        }
        const edge = { ...flatTop(el, rect) };
        // The carousel badge overlaps the left end of the card's top edge.
        const badge = el.querySelector(":scope > [data-snow-exclude]")?.getBoundingClientRect();
        if (badge && badge.bottom >= edge.top && badge.left <= edge.left) {
          const skip = Math.max(0, badge.right + 6 - edge.left);
          edge.left += skip;
          edge.width -= skip;
        }
        drawDrift(surface!, edge, reduced ? .65 : Math.min(1, (total - deposit.start) / 16), deposit.seed);
      }
    }

    // A brief gust builds up and settles gradually, with a different pause each time.
    if (!reduced) storm -= dt;
    if (storm < -8) storm = 32 + Math.random() * 45;
    const gust = storm < 0 ? Math.sin(-storm * Math.PI / 8) ** 2 : 0;
    total += dt * (1 + gust * 2.8);
    const base = width < 680 ? 108 : 210;
    const count = base * (1 + 1.45 * gust);
    context.fillStyle = "#fff";
    for (let i = 0; i < count; i++) {
      const f = flakes[i];
      const speed = 34 + 68 * f.depth;
      if (!reduced) {
        f.y = (f.y + dt * speed * (1 + gust * 1.65) / height) % 1;
        f.x = (1 + f.x + dt * (Math.sin(now / 1800 + f.phase) * 12 + gust * speed) / width) % 1;
      }
      const x = f.x * width, y = f.y * height;
      if (board && x > board.left && x < board.right && y > board.top && y < board.bottom) continue;
      const r = .65 + f.depth * 1.6;
      context.globalAlpha = (.28 + f.depth * .48) * Math.min(1, (count - i) / 12);
      context.beginPath();
      context.ellipse(x, y, r, r * (1.18 + gust), -.48 * gust + .32 * Math.sin(f.phase), 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    context.drawImage(banks, 0, 0, width, height);
    for (let i = powder.length - 1; i >= 0; i--) {
      const p = powder[i];
      p.age += dt;
      if (p.age >= p.life) { powder.splice(i, 1); continue; }
      p.vx *= Math.exp(-dt * p.drag);
      p.vy += dt * 520;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      context.globalAlpha = 1 - (p.age / p.life) ** 2;
      context.drawImage(p.sprite, p.x, p.y, p.size, p.size);
    }
    context.globalAlpha = 1;
    // Follow moving badges between cached surface redraws, including falling flakes.
    for (const badge of badges) {
      const rect = badge.getBoundingClientRect();
      context.clearRect(rect.left - 3, rect.top - 3, rect.width + 6, rect.height + 7);
    }
  }

  // A hidden layer has no layout box. Stop all frames outside Christmas screens.
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) {
      powder.length = 0;
      scene = null;
      badges = [];
      total = 0;
      banks.width = canvas.width = 0;
      return;
    }
    const ratio = Math.min(2, window.devicePixelRatio);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    banks.width = canvas.width;
    banks.height = canvas.height;
    surface.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    lastScan = -Infinity;
    frame = requestAnimationFrame(draw);
  });
  observer.observe(canvas);
  const invalidate = () => { lastScan = -Infinity; };
  document.addEventListener("scroll", invalidate, true);
  document.addEventListener("click", disturb, true);
  return () => {
    observer.disconnect();
    document.removeEventListener("scroll", invalidate, true);
    cancelAnimationFrame(frame);
    document.removeEventListener("click", disturb, true);
  };
}

export function Snowfall() {
  const layer = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => weather(layer.current!, reduced), [reduced]);
  return <Layer aria-hidden ref={layer} />;
}
