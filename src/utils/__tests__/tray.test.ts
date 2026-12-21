import { describe, expect, it } from "vitest";
import { createStream } from "../../features/normalEngine";
import { EMPTY_BOARD } from "../../mocks/gameData";
import { createPieceInstance } from "../pieceUtils";
import {
  canCompleteTray,
  ensureCompletableTray,
  rerollCandidates,
} from "../tray";
import type { Board, PieceTemplate, Tray } from "../../types";

const MONO: PieceTemplate = { id: "test-mono", cells: [[0, 0]] };
const DOMINO: PieceTemplate = { id: "test-domino", cells: [[0, 0], [0, 1]] };
const FILL_DOMINO: PieceTemplate = { ...DOMINO, id: "fill-test-domino", color: "fill", special: "fill" };
const PENTA: PieceTemplate = { id: "test-penta", cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] };

// Every cell filled except the given ones plus one isolated hole per row and column, so
// no line is ever complete and no clear can open up space.
function boardWithHoles(holes: [number, number][]): Board {
  const board = EMPTY_BOARD.map((row) => row.map(() => "red" as string | null));
  [...holes, [0, 6], [1, 5], [2, 7], [3, 4], [4, 0], [5, 2], [6, 1], [7, 3]].forEach(([r, c]) => {
    board[r][c] = null;
  });
  return board;
}

function trayOf(...pieces: (PieceTemplate | null)[]): Tray {
  return pieces.map((piece) => (piece ? createPieceInstance(piece) : null)) as Tray;
}

describe("tray solver", () => {
  // Only (0,0)–(0,3) can hold a domino.
  const board = boardWithHoles([[0, 0], [0, 1], [0, 2], [0, 3]]);

  it("simulates the fill block filling its neighbours", () => {
    expect(canCompleteTray(board, trayOf(DOMINO, DOMINO, null))).toBe(true);
    // A fill domino takes at least three of the four cells, leaving no room for another.
    expect(canCompleteTray(board, trayOf(FILL_DOMINO, FILL_DOMINO, null))).toBe(false);
  });

  it("keeps a completable tray and rerolls a stuck one, leaving empty slots empty", () => {
    const random = createStream(7).random;
    const completable = trayOf(DOMINO, null, DOMINO);
    expect(ensureCompletableTray(board, completable, [MONO], 0, random)).toBe(completable);

    const stuck = trayOf(FILL_DOMINO, null, FILL_DOMINO);
    const rerolled = ensureCompletableTray(board, stuck, [MONO], 0, random);
    expect(rerolled[1]).toBeNull();
    expect(rerolled[0]?.id).toBe(MONO.id);
    expect(rerolled[2]?.id).toBe(MONO.id);
    expect(canCompleteTray(board, rerolled)).toBe(true);
  });

  it("biases reroll candidates toward small pieces with combo correction", () => {
    const count = (bias: number) =>
      rerollCandidates(400, [MONO, PENTA], createStream(3).random, bias)
        .filter((piece) => piece.id === MONO.id).length;
    expect(count(0.9)).toBeGreaterThan(count(0) + 100);
  });
});
