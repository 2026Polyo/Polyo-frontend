import type { CatCell } from "./catRegions";

export const CAT_STROKE = 1.5;

const directions = [
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: -1 },
];

interface Edge {
  x: number;
  y: number;
  dir: number;
}

// Walk exposed edges with the coat on the right. At a diagonal contact,
// turn right first so the two corners stay separate.
export function catOutline(
  cells: readonly CatCell[],
  stepX: number,
  stepY: number,
  gap: number,
): string {
  const maxRadius = (Math.min(stepX, stepY) - gap - CAT_STROKE) / 2;
  if (maxRadius <= 0) return "";
  const filled = new Set(cells.map(([r, c]) => `${r},${c}`));
  const edges = new Map<string, Edge>();
  for (const [r, c] of cells) {
    directions.forEach(({ dx, dy }, dir) => {
      if (filled.has(`${r - dx},${c + dy}`)) return;
      const x = c + Number(dir === 1 || dir === 2);
      const y = r + Number(dir === 2 || dir === 3);
      edges.set(`${x},${y},${dir}`, { x, y, dir });
    });
  }

  const inset = (gap + CAT_STROKE) / 2;
  const paths: string[] = [];
  const visited = new Set<Edge>();
  for (const start of edges.values()) {
    if (visited.has(start)) continue;
    let edge = start;
    let path = "";
    do {
      visited.add(edge);
      const incoming = directions[edge.dir];
      const x = edge.x + incoming.dx;
      const y = edge.y + incoming.dy;
      const right = (edge.dir + 1) % 4;
      const next = edges.get(`${x},${y},${right}`)
        ?? edges.get(`${x},${y},${edge.dir}`)
        ?? edges.get(`${x},${y},${(edge.dir + 3) % 4}`)!;
      if (next.dir !== edge.dir) {
        // Intersect the two inset lines and join their tangents with a quarter circle.
        const outgoing = directions[next.dir];
        const cx = x * stepX - gap / 2 - (incoming.dy + outgoing.dy) * inset;
        const cy = y * stepY - gap / 2 + (incoming.dx + outgoing.dx) * inset;
        const convex = next.dir === right;
        const radius = Math.min(maxRadius, convex ? 6.25 : 4);
        path += `${path ? "L" : "M"}${cx - incoming.dx * radius} ${cy - incoming.dy * radius}`;
        path += `A${radius} ${radius} 0 0 ${convex ? 1 : 0} ${cx + outgoing.dx * radius} ${cy + outgoing.dy * radius}`;
      }
      edge = next;
    } while (edge !== start);
    paths.push(path + "Z");
  }
  return paths.join(" ");
}
