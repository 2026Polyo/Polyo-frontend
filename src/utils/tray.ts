import { PIECES } from "../mocks/gameData";
import {
  createPieceInstance,
  randomPiece,
  randomPieceTemplate,
} from "./pieceUtils";
import { clearLines, cloneBoard } from "./boardUtils";
import { getPlacements, getSurroundingEmptyCells, placePiece } from "./placement";
import { shuffle } from "./shuffle";
import type { Board, PieceInstance, PieceTemplate, Tray } from "../types";

const TRAY_SIZE = 3;
const RANDOM_TRAY_ATTEMPTS = 300;
const SIMULATION_COLOR = "cyan";
// Bound search by simulated states so CPU speed cannot change the result.
const MAX_STATES = 3000;

function boardKey(board: Board): string {
  return board
    .map((row) => row.map((cell) => (cell ? 1 : 0)).join(""))
    .join("");
}

// Board after placing a piece, including deterministic special effects that can block the
// rest of the tray. The fill block fills every empty neighbour, so it must be simulated.
// Effects that only remove blocks (line, bomb, spread-clear) are left out: ignoring them
// keeps the check conservative, so a tray judged completable stays completable.
function simulatePlacement(board: Board, piece: PieceInstance, row: number, col: number): Board {
  const placed = placePiece(board, piece, row, col);
  if (piece.special !== "fill") return placed.board;

  const fillCells = getSurroundingEmptyCells(placed.placedBoard, piece, row, col);
  if (!fillCells.length) return placed.board;
  const filledBoard = cloneBoard(placed.placedBoard);
  fillCells.forEach(({ row: r, col: c }) => {
    filledBoard[r][c] = piece.color;
  });
  return clearLines(filledBoard).board;
}

function canCompleteTrayMemo(
  board: Board,
  pieces: PieceTemplate[],
  memo: Map<string, boolean>,
): boolean {
  if (!pieces.length) return true;

  // Order of remaining pieces doesn't change solvability, so sort ids for cache hits.
  const key = `${boardKey(board)}|${pieces
    .map((piece) => piece.id)
    .sort()
    .join(",")}`;
  const cached = memo.get(key);
  if (cached !== undefined) return cached;

  if (memo.size >= MAX_STATES) return false;
  const result = pieces.some((piece, pieceIndex) => {
    const remainingPieces = pieces.filter((_, index) => index !== pieceIndex);
    const placements = getPlacements(board, piece);

    return placements.some(({ row, col }) => {
      const placed = simulatePlacement(
        board,
        { ...piece, color: piece.color ?? SIMULATION_COLOR, uid: "sim" },
        row,
        col,
      );
      return canCompleteTrayMemo(placed, remainingPieces, memo);
    });
  });

  memo.set(key, result);
  return result;
}

function findSolvableTray(
  board: Board,
  memo: Map<string, boolean>,
  deck: PieceTemplate[],
  random: () => number,
): PieceTemplate[] | null {
  // Shuffle to avoid always returning the same tray on repeated calls.
  const shuffled = shuffle(deck, random);
  for (const first of shuffled) {
    if (memo.size >= MAX_STATES) return null;
    for (const second of shuffled) {
      for (const third of shuffled) {
        const tray = [first, second, third];
        if (canCompleteTrayMemo(board, tray, memo)) {
          return tray;
        }
      }
    }
  }
  return null;
}

// Replace the given tray slots with new random pieces from the deck, keeping the tray solvable.
export function rerollSlots(
  board: Board,
  tray: Tray,
  slotIndices: number[],
  deck: PieceTemplate[] = PIECES,
  random = Math.random,
  bias = 0,
): Tray {
  const targets = new Set(slotIndices);
  const memo = new Map<string, boolean>();

  for (let attempt = 0; attempt < RANDOM_TRAY_ATTEMPTS; attempt += 1) {
    if (memo.size >= MAX_STATES) break;
    const candidateTray = tray.map((piece, index) =>
      targets.has(index) && piece
        ? createPieceInstance(pickBiasedTemplate(deck, bias, random), random)
        : piece,
    ) as Tray;
    if (
      canCompleteTrayMemo(
        board,
        candidateTray.filter((p): p is PieceInstance => p !== null),
        memo,
      )
    ) {
      return candidateTray;
    }
  }

  // No solvable random fill found for those slots; reroll the whole tray instead.
  return nextTray(board, deck, bias, random);
}

// Build `count` random piece instances (from the deck) to offer as reroll replacement candidates.
export function rerollCandidates(
  count: number,
  deck: PieceTemplate[] = PIECES,
  random = Math.random,
  bias = 0,
): PieceInstance[] {
  return Array.from({ length: count }, () =>
    createPieceInstance(pickBiasedTemplate(deck, bias, random), random),
  );
}

// Every deck piece template as a fresh instance, for the "pick from the deck" reroll level.
export function deckPieceInstances(
  deck: PieceTemplate[] = PIECES,
  random = Math.random,
): PieceInstance[] {
  return deck.map(piece => createPieceInstance(piece, random));
}

// Replace a single random non-empty tray slot with a new deck piece, keeping the tray solvable.
export function rerollOnePiece(
  board: Board,
  tray: Tray,
  deck: PieceTemplate[] = PIECES,
  random = Math.random,
  bias = 0,
): Tray {
  const filledSlots = filledSlotIndices(tray);
  if (!filledSlots.length) return tray;

  const slotIndex = filledSlots[Math.floor(random() * filledSlots.length)];
  const withCandidate = (template: PieceTemplate): Tray =>
    tray.map((piece, index) =>
      index === slotIndex ? createPieceInstance(template, random) : piece,
    ) as Tray;

  const memo = new Map<string, boolean>();

  for (let attempt = 0; attempt < RANDOM_TRAY_ATTEMPTS; attempt += 1) {
    if (memo.size >= MAX_STATES) break;
    const candidateTray = withCandidate(pickBiasedTemplate(deck, bias, random));
    if (
      canCompleteTrayMemo(
        board,
        candidateTray.filter((p): p is PieceInstance => p !== null),
        memo,
      )
    ) {
      return candidateTray;
    }
  }

  // Exhaustively look for any deck template that keeps the tray completable.
  memo.clear();
  for (const template of deck) {
    if (memo.size >= MAX_STATES) break;
    const candidateTray = withCandidate(template);
    if (
      canCompleteTrayMemo(
        board,
        candidateTray.filter((p): p is PieceInstance => p !== null),
        memo,
      )
    ) {
      return candidateTray;
    }
  }

  // No single swap keeps it solvable; fall back to a fresh full tray.
  return nextTray(board, deck, bias, random);
}

// Pick a template, biased toward smaller pieces when `bias` > 0 (combo-correction augment).
// bias is 0..1; higher means small pieces are much more likely.
function pickBiasedTemplate(
  deck: PieceTemplate[],
  bias: number,
  random: () => number,
): PieceTemplate {
  if (bias <= 0) return randomPieceTemplate(deck, random);
  const weights = deck.map(
    (piece) => 1 / Math.pow(piece.cells.length, bias * 2),
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = random() * total;
  for (let i = 0; i < deck.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return deck[i];
  }
  return deck[deck.length - 1];
}

function filledSlotIndices(tray: Tray): number[] {
  return tray.reduce<number[]>((slots, piece, index) => {
    if (piece) slots.push(index);
    return slots;
  }, []);
}

// Whether every remaining piece of the tray can still be placed on the board in some order.
export function canCompleteTray(board: Board, tray: Tray): boolean {
  const pieces = tray.filter((p): p is PieceInstance => p !== null);
  return canCompleteTrayMemo(board, pieces, new Map());
}

// Keep the tray when its remaining pieces can still all be placed; otherwise reroll those
// slots (empty slots stay empty unless the reroll has to fall back to a fresh tray).
export function ensureCompletableTray(
  board: Board,
  tray: Tray,
  deck: PieceTemplate[] = PIECES,
  bias = 0,
  random = Math.random,
): Tray {
  const slots = filledSlotIndices(tray);
  if (!slots.length || canCompleteTray(board, tray)) return tray;
  return rerollSlots(board, tray, slots, deck, random, bias);
}

export function nextTray(
  board: Board | null,
  deck: PieceTemplate[] = PIECES,
  bias = 0,
  random = Math.random,
): Tray {
  if (!board)
    return Array.from({ length: TRAY_SIZE }, () => randomPiece(deck, random)) as Tray;

  // Share one memo across all attempts to avoid recomputing subproblems.
  const memo = new Map<string, boolean>();

  for (let attempt = 0; attempt < RANDOM_TRAY_ATTEMPTS; attempt += 1) {
    if (memo.size >= MAX_STATES) break;
    const tray = Array.from({ length: TRAY_SIZE }, () =>
      pickBiasedTemplate(deck, bias, random),
    );
    if (canCompleteTrayMemo(board, tray, memo)) {
      return tray.map(piece => createPieceInstance(piece, random)) as Tray;
    }
  }

  const fallback = findSolvableTray(board, new Map(), deck, random);
  if (fallback) return fallback.map(piece => createPieceInstance(piece, random)) as Tray;

  // No solution within the search budget; return random pieces.
  // The game will trigger game-over naturally if none can be placed.
  return Array.from({ length: TRAY_SIZE }, () => randomPiece(deck, random)) as Tray;
}
