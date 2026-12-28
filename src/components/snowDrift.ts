const clamp = (value: number) => Math.max(0, Math.min(1, value));

type Edge = Pick<DOMRect, "left" | "top" | "width" | "height">;

// Resolve elliptical and percentage radii before applying CSS's overlap limit.
export function flatTop(el: Element, rect: DOMRect): Edge {
  const css = getComputedStyle(el);
  const w = el instanceof HTMLElement ? el.offsetWidth || rect.width : rect.width;
  const h = el instanceof HTMLElement ? el.offsetHeight || rect.height : rect.height;
  function length(value: string, axis: number) {
    return (parseFloat(value) || 0) * (value.endsWith("%") ? axis / 100 : 1);
  }
  function radius(value: string) {
    const [x, y = x] = value.split(/\s+/);
    return { x: length(x, w), y: length(y, h) };
  }
  const tl = radius(css.borderTopLeftRadius), tr = radius(css.borderTopRightRadius);
  const bl = radius(css.borderBottomLeftRadius), br = radius(css.borderBottomRightRadius);
  const scale = Math.min(1, w / (tl.x + tr.x), w / (bl.x + br.x),
    h / (tl.y + bl.y), h / (tr.y + br.y)) * rect.width / w;
  const left = (tl.y ? tl.x * scale : 0) + 1;
  const right = (tr.y ? tr.x * scale : 0) + 1;
  return { left: rect.left + left, width: Math.max(0, rect.width - left - right),
    top: rect.top, height: rect.height };
}

// Vary the height, compaction and first contact along each exposed edge.
export function drawDrift(ctx: CanvasRenderingContext2D, rect: Edge, amount: number, seed: number) {
  const width = rect.width;
  const base = rect.top + 1;
  const height = Math.min(12, rect.height * .23, width * .105);
  if (amount < .01 || height < 1) return;
  const path = new Path2D();
  path.moveTo(0, 0);
  const steps = Math.ceil(width / 2);
  for (let i = 0; i <= steps; i++) {
    const x = width * i / steps;
    const variation = .52 * Math.sin(x / 18 + seed) + .32 * Math.sin(x / 7 - seed)
      + .13 * Math.sin(x / 3 + seed) + .06 * Math.cos(x * 2);
    const edge = Math.sqrt(clamp(Math.min(x, width - x) / 9));
    const depth = Math.max(0, amount * .94 + variation * Math.sqrt(amount) * .54 - .07);
    path.lineTo(x, -height * edge * depth);
  }
  for (let i = steps; i >= 0; i--) {
    const x = width * i / steps;
    const lip = Math.max(0, Math.sin(x / 8 + seed)) ** 6;
    path.lineTo(x, amount * Math.min(1, x / 6, (width - x) / 6) * (1 + 2.4 * lip));
  }
  path.closePath();
  ctx.save();
  ctx.translate(rect.left, base);
  ctx.globalAlpha = clamp(amount * 8);
  const light = ctx.createLinearGradient(0, -height * amount, 0, 3);
  light.addColorStop(0, "#ffffff");
  light.addColorStop(.58, "#effaff");
  light.addColorStop(.88, "#c6e4f6");
  light.addColorStop(1, "#91bedc");
  ctx.fillStyle = light;
  ctx.fill(path);
  ctx.restore();
}

export type Powder = {
  x: number; y: number; vx: number; vy: number; age: number; life: number;
  size: number; drag: number; sprite: HTMLCanvasElement;
};

// Cache irregular clusters of tiny crystals so a puff needs only one draw per cluster.
function crystalCluster(index: number) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 48;
  const ctx = sprite.getContext("2d")!;
  const mist = ctx.createRadialGradient(24, 24, 0, 24, 24, 23);
  mist.addColorStop(0, "#f6fcff99");
  mist.addColorStop(1, "#ffffff00");
  ctx.fillStyle = mist;
  ctx.fillRect(0, 0, 48, 48);
  for (let i = 0; i < 42; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 22;
    const size = Math.random() * (index % 2 ? 2.2 : 4) + 1;
    const x = 24 + Math.cos(angle) * radius, y = 24 + Math.sin(angle) * radius;
    ctx.fillStyle = i % 4 ? "#ffffffea" : "#bce6ffca";
    ctx.beginPath();
    ctx.moveTo(x - size, y);
    ctx.lineTo(x, y - size * .8);
    ctx.lineTo(x + size, y + size * .3);
    ctx.lineTo(x - size * .4, y + size);
    ctx.fill();
  }
  return sprite;
}

// Reuse a bounded ring of clusters. A new burst replaces the oldest particles first.
export function createPowder() {
  const sprites = Array.from({ length: 6 }, (_, index) => crystalCluster(index));
  const pool: Powder[] = Array.from({ length: 100 }, (_, index) => ({
    x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, size: 0, drag: 0,
    sprite: sprites[index % sprites.length],
  }));
  let cursor = 0;
  let remaining = 0;

  function emit(rect: Edge, amount: number) {
    if (rect.width < 10) return;
    const count = Math.min(34, Math.ceil(4 + rect.width * amount * .18));
    for (let i = 0; i < count; i++) {
      const p = pool[cursor];
      cursor = (cursor + 1) % pool.length;
      const offset = (i + Math.random()) / count - .5;
      p.size = (5 + Math.random() ** 2 * 28) * (.45 + amount * .75);
      p.x = rect.left + rect.width * (.5 + offset * .85) - p.size / 2;
      p.y = rect.top - p.size / 2;
      p.age = 0;
      p.life = .35 + Math.random() * .55;
      p.vx = offset * 240 + Math.random() * 150 - 75;
      p.vy = -25 - Math.random() * 195;
      p.drag = 1 + Math.random() * 3;
    }
    remaining = .9;
  }

  function paint(ctx: CanvasRenderingContext2D, dt: number) {
    if (remaining <= 0) return;
    remaining -= dt;
    for (const p of pool) {
      if (p.age >= p.life) continue;
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vx *= Math.exp(-dt * p.drag);
      p.vy += dt * 520;
      p.x += dt * p.vx;
      p.y += dt * p.vy;
      ctx.globalAlpha = 1 - (p.age / p.life) ** 2;
      ctx.drawImage(p.sprite, p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
  return { emit, paint };
}
