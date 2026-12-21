import { useEffect, useRef } from "react";
import styled from "@emotion/styled";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { createPowder, drawDrift, flatTop } from "./snowDrift";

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

// Only exposed, stationary roofs. Child controls share their panel's snow.
// Keep gameplay, transparent layouts and transformed carousel slides clear.
const surfaces = [
  ".start-games", ".start-utilities", ".start-profile", ".start-logout",
  ".builder-library", ".builder-header .menu-primary",
  ".shop-wallet", ".shop-products .shop-purchase",
  ".ranking-card", ".multiplayer-panel", ".create-room-card", ".vs-room-info",
  ".practice-controls", ".practice-palette",
  ".profile-panel", ".deck-panel",
  ".game-settings-menu", ".start-dialog", ".block-reward-panel",
  ".augment-choice-panel", ".reroll-panel", ".game-over",
].join(",");

function weather(canvas: HTMLCanvasElement, banks: HTMLCanvasElement, reduced: boolean) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const flakes = Array.from({ length: 520 }, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random() ** 2,
    phase: Math.random() * Math.PI * 2,
  }));
  let deposits = new WeakMap<Element, { start: number; seed: number }>();
  let powder: ReturnType<typeof createPowder> | undefined;
  let lastPaint = -Infinity;
  let movingUntil = 0;
  let edges: { el: Element; edge: ReturnType<typeof flatTop>; amount: number }[] = [];
  const paths = new Array<Path2D>(6);
  let badgeRects: DOMRect[] = [];
  let frame = 0, previous = 0, lastScan = -Infinity, total = 0;
  let storm = 22 + Math.random() * 22;
  let width = 0, height = 0;
  let scene: Element | null = null;
  let badges: Element[] = [];
  const surface = banks.getContext("2d");
  if (!surface) return;
  let board: DOMRect | undefined;

  function disturb(event: MouseEvent) {
    const clicked = event.target;
    if (reduced || !(clicked instanceof Element)) return;
    const target = edges.find(entry => entry.el.contains(clicked));
    if (!target) return;
    const el = target.el;
    const deposit = deposits.get(el);
    if (!deposit) return;
    const amount = Math.min(1, (total - deposit.start) / 16);
    deposit.start = total;
    lastPaint = -Infinity;
    if (amount > .01) powder?.emit(target.edge, amount);
  }

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (now - previous < (reduced ? 125 : 30)) return;
    const dt = Math.min(.075, (now - previous) / 1000);
    previous = now;
    const context = ctx!;
    context.clearRect(0, 0, width, height);
    const tracking = now < movingUntil;
    if (!scene?.isConnected || now - lastScan > (tracking ? 65 : 500)) {
      lastScan = now;
      const next = document.querySelector('main[data-game-theme="theme_christmas"]');
      if (next !== scene) {
        scene = next;
        deposits = new WeakMap();
        total = 0;
      }
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]');
      const targets = Array.from((dialog ?? scene)?.querySelectorAll(surfaces) ?? []);
      badges = Array.from(document.querySelectorAll("[data-snow-exclude], .builder-check"));
      const rects = badges.map(badge => badge.getBoundingClientRect());
      const badgesMoved = rects.length !== badgeRects.length || rects.some((rect, i) =>
        rect.left !== badgeRects[i].left || rect.top !== badgeRects[i].top ||
        rect.width !== badgeRects[i].width || rect.height !== badgeRects[i].height);
      badgeRects = rects;
      if (dialog?.matches(surfaces)) targets.push(dialog);
      board = scene?.querySelector(".board-surface")?.getBoundingClientRect();
      const nextEdges: typeof edges = [];
      for (const el of targets) {
        if (el !== dialog && el.parentElement?.closest(surfaces)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 23 || rect.height < 22 || rect.top < 0 || rect.top > height ||
            rect.right < 0 || rect.left > width) continue;
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 6);
        if (!hit || !el.contains(hit)) continue;
        const edge = flatTop(el, rect);
        if (edge.width < 24) continue;
        let deposit = deposits.get(el);
        if (!deposit) {
          deposit = { start: total, seed: Math.random() * 100 };
          deposits.set(el, deposit);
        }
        nextEdges.push({ el, edge, amount: -1 });
      }
      const changed = nextEdges.length !== edges.length || nextEdges.some(({ el, edge }, i) => {
        const prev = edges[i];
        return el !== prev.el || edge.left !== prev.edge.left || edge.top !== prev.edge.top ||
          edge.width !== prev.edge.width || edge.height !== prev.edge.height;
      });
      if (changed || badgesMoved) {
        edges = nextEdges;
        surface!.clearRect(0, 0, width, height);
        lastPaint = -Infinity;
      }
    }

    // Only repaint the narrow strips where snow depth is still changing.
    let repainted = false;
    if (now - lastPaint >= 120) {
      lastPaint = now;
      for (const entry of edges) {
        const deposit = deposits.get(entry.el)!;
        const amount = reduced ? .65 : Math.min(1, (total - deposit.start) / 16);
        if (entry.amount === amount) continue;
        const edge = entry.edge;
        surface!.clearRect(edge.left - 1, edge.top - 20, edge.width + 2, 27);
        drawDrift(surface!, edge, amount, deposit.seed);
        repainted = true;
        entry.amount = amount;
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
    for (let i = 0; i < paths.length; i++) paths[i] = new Path2D();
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
      const alpha = (.28 + f.depth * .48) * Math.min(1, (count - i) / 12);
      const path = paths[Math.min(paths.length - 1, Math.floor(alpha * 7))];
      const angle = -.48 * gust + .32 * Math.sin(f.phase);
      path.moveTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
      path.ellipse(x, y, r, r * (1.18 + gust), angle, 0, Math.PI * 2);
    }
    for (let i = 0; i < paths.length; i++) {
      context.globalAlpha = (i + .5) / 7;
      context.fill(paths[i]);
    }
    context.globalAlpha = 1;
    powder?.paint(context, dt);
    // Follow moving badges between cached surface redraws, including falling flakes.
    for (let i = 0; i < badges.length; i++) {
      const rect = tracking ? badges[i].getBoundingClientRect() : badgeRects[i];
      if (repainted || tracking) surface!.clearRect(rect.left - 3, rect.top - 3, rect.width + 6, rect.height + 7);
      context.clearRect(rect.left - 3, rect.top - 3, rect.width + 6, rect.height + 7);
    }
  }

  // A hidden layer has no layout box. Stop all frames outside Christmas screens.
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) {
      powder = undefined;
      edges = [];
      scene = null;
      badges = [];
      badgeRects = [];
      changes.disconnect();
      total = 0;
      banks.width = canvas.width = 0;
      return;
    }
    if (!reduced) powder ??= createPowder();
    changes.observe(document.body, { childList: true, subtree: true });
    edges = [];
    const ratio = Math.min(1.5, window.devicePixelRatio);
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
  function trackMotion(event: TransitionEvent) {
    if (!width || !(event.target instanceof Element) ||
        !["transform", "translate", "width", "height", "left", "top"].includes(event.propertyName)) return;
    if (event.target.matches(surfaces) || event.target.closest("[data-side]")) {
      movingUntil = performance.now() + 650;
      invalidate();
    }
  }
  const changes = new MutationObserver(records => {
    if (width && records.some(record => {
      const node = record.target;
      return node instanceof Element && !node.closest(".board, .board-surface, .score-row, .bonus-status");
    })) invalidate();
  });
  document.addEventListener("transitionrun", trackMotion, true);
  document.addEventListener("transitionend", trackMotion, true);
  document.addEventListener("scroll", invalidate, true);
  document.addEventListener("click", disturb, true);
  return () => {
    observer.disconnect();
    changes.disconnect();
    document.removeEventListener("transitionrun", trackMotion, true);
    document.removeEventListener("transitionend", trackMotion, true);
    document.removeEventListener("scroll", invalidate, true);
    cancelAnimationFrame(frame);
    document.removeEventListener("click", disturb, true);
  };
}

export function Snowfall() {
  const layer = useRef<HTMLCanvasElement>(null);
  const banks = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => weather(layer.current!, banks.current!, reduced), [reduced]);
  return <><Layer aria-hidden ref={banks} /><Layer aria-hidden ref={layer} /></>;
}
