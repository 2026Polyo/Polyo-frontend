import type { PieceInstance } from "../types";
import { pieceBounds } from "../utils/pieceUtils";

export interface Point {
  x: number;
  y: number;
}

export interface PlacedPiece extends Point {
  piece: PieceInstance;
}

const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x: number, y: number) => `${x},${y}`;

export function boundsOf(layout: PlacedPiece[]) {
  let left = 0, right = 0, top = 0, bottom = 0;
  for (const { piece, x, y } of layout) {
    const { rows, cols } = pieceBounds(piece);
    left = Math.min(left, x);
    right = Math.max(right, x + cols);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + rows);
  }
  return { left, right, top, bottom };
}

// Each candidate joins a real cell edge. Empty corners in a shape can interlock.
export function attach(layout: PlacedPiece[], piece: PieceInstance, target?: Point): PlacedPiece {
  if (!layout.length) return { piece, x: 0, y: 0 };
  const occupied = new Set<string>();
  const cells: Point[] = [];
  for (const placed of layout) {
    for (const [row, col] of placed.piece.cells) {
      const x = placed.x + col;
      const y = placed.y + row;
      occupied.add(key(x, y));
      cells.push({ x, y });
    }
  }

  const { left, right, top, bottom } = boundsOf(layout);
  const { rows, cols } = pieceBounds(piece);
  const aim = target ?? { x: (left + right) / 2, y: (top + bottom) / 2 };
  const visited = new Set<string>();
  let bestScore = Infinity;
  let best: PlacedPiece | undefined;

  for (const cell of cells) {
    for (const [dx, dy] of sides) {
      const edgeX = cell.x + dx;
      const edgeY = cell.y + dy;
      if (occupied.has(key(edgeX, edgeY))) continue;
      for (const [row, col] of piece.cells) {
        const x = edgeX - col;
        const y = edgeY - row;
        const origin = key(x, y);
        if (visited.has(origin)) continue;
        visited.add(origin);
        if (piece.cells.some(([r, c]) => occupied.has(key(x + c, y + r)))) continue;

        let contacts = 0;
        for (const [r, c] of piece.cells) {
          for (const [sx, sy] of sides) {
            if (occupied.has(key(x + c + sx, y + r + sy))) contacts++;
          }
        }
        const width = Math.max(right, x + cols) - Math.min(left, x);
        const height = Math.max(bottom, y + rows) - Math.min(top, y);
        const distance = Math.hypot(x + cols / 2 - aim.x, y + rows / 2 - aim.y);
        // Prefer a compact outline and shared edges, with the drop guiding the side.
        const score = width * height * 0.35 + Math.abs(width - height)
          - contacts * 3 + distance * (target ? 2.5 : 0.5);
        if (score < bestScore) {
          bestScore = score;
          best = { piece, x, y };
        }
      }
    }
  }
  if (!best) throw new Error("블록 모양에 채워진 칸이 없습니다.");
  return best;
}

export function packDeck(pieces: PieceInstance[]) {
  const layout: PlacedPiece[] = [];
  for (const piece of pieces) layout.push(attach(layout, piece));
  return layout;
}
