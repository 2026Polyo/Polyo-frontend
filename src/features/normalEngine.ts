import { createRewardChoices } from "../mocks/specials";
import { augmentDetails, AUGMENT_CHOICE_COUNT } from "../mocks/augmentData";
import { EMPTY_BOARD } from "../mocks/gameData";
import type { AugmentState, Board, BonusTimeState, ItemSlots, PieceInstance, PieceTemplate, Tray } from "../types";
import { canPlace } from "../utils/placement";
import { shuffleInPlace } from "../utils/shuffle";
import { canCompleteTray, ensureCompletableTray, nextTray } from "../utils/tray";
import {
  getAugmentLevel, getAugmentMaxLevel, getComboCorrectionBias,
  getNextAugmentStateAfterPlacement, getTotalAugmentLevels,
} from "./augments";
import { advanceBonusPlacement, createBonusTray, elapseBonusTime } from "./bonusTime";
import { getItemComboStep, getRandomItemType, ITEM_GAIN_SCORE } from "./items";
import { resolvePlacement, type ResolvePlacementInput } from "./resolvePlacement";

// Each action owns a local stream. Only its uint32 cursor crosses action boundaries.
export function createStream(seed: number) {
  let cursor = seed >>> 0;
  function random() {
    cursor = (cursor + 0x9e3779b9) >>> 0;
    let x = Math.imul(cursor ^ (cursor >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return ((x ^ (x >>> 16)) >>> 0) / 0x100000000;
  }
  return { random, state: () => cursor };
}

export function startNormal(seed: number, deck: PieceTemplate[]) {
  const rng = createStream(seed);
  const tray = nextTray(EMPTY_BOARD, deck, 0, rng.random);
  return { tray, rngState: rng.state() };
}

// Viewing a choice again must not consume the next placement's randomness.
export function augmentChoices(state: AugmentState, rngState: number) {
  const rng = createStream(rngState ^ 0x415547 ^ getTotalAugmentLevels(state));
  const pool = augmentDetails.filter(
    ({ id }) => getAugmentLevel(state, id) < getAugmentMaxLevel(id),
  );
  return shuffleInPlace(pool, rng.random).slice(0, AUGMENT_CHOICE_COUNT);
}

export function rewardChoices(count: number, unlocked: string[], rngState: number, granted: number) {
  return createRewardChoices(count, unlocked, createStream(rngState ^ 0x535043 ^ granted).random);
}

export function advanceClock(current: BonusTimeState, elapsedMs: number) {
  const next = elapseBonusTime(current, elapsedMs);
  const expired = current.remainingMs > 0 && next.remainingMs === 0;
  return {
    expired,
    bonusTime: expired ? { ...next, regularTray: null } : next,
    restoredTray: expired ? current.regularTray : null,
  };
}

export interface TurnState extends Omit<ResolvePlacementInput, "row" | "col" | "piece" | "random" | "preview"> {
  tray: Tray;
  deck: PieceTemplate[];
  bonusTime: BonusTimeState;
  itemSlots: ItemSlots;
  score: number;
  rngState: number;
}

// The tray solver cannot foresee the random spread-fill augment. True when spread-fill fired
// on this placement and is what left the remaining pieces with no way to be placed; a tray
// the player blocked on their own (it was stuck even without the spread) is left alone.
function spreadBlockedTray(
  state: TurnState, piece: PieceInstance, row: number, col: number, settledBoard: Board, tray: Tray,
): boolean {
  if (piece.special === "fill" || getAugmentLevel(state.augmentState, "spread-fill") <= 0) return false;
  if (canCompleteTray(settledBoard, tray)) return false;
  // Preview skips the random augments and never calls `random`, so this consumes no randomness.
  const withoutSpread = resolvePlacement({ ...state, piece, row, col, preview: true, random: () => 0 });
  return canCompleteTray(withoutSpread.settledBoard, tray);
}

// Replace a restored regular tray's pieces when bonus placements left them no way to be
// placed. Returns null when the tray is still completable (nothing to change).
export function revalidateRestoredTray(
  board: Board, tray: Tray, deck: PieceTemplate[], augmentState: AugmentState, rngState: number,
): { tray: Tray; rngState: number } | null {
  if (canCompleteTray(board, tray)) return null;
  const rng = createStream(rngState);
  const next = ensureCompletableTray(board, tray, deck, getComboCorrectionBias(augmentState), rng.random);
  return { tray: next, rngState: rng.state() };
}

export function playTurn(
  state: TurnState,
  { slot, row, col }: { slot: number; row: number; col: number },
  hard?: { tray: Tray; score: number },
) {
  const piece = state.tray[slot];
  if (!piece || !Number.isInteger(row) || !Number.isInteger(col) ||
      !canPlace(state.board, piece, row, col)) return null;

  const rng = createStream(state.rngState);
  const outcome = resolvePlacement({ ...state, piece, row, col, random: rng.random });
  const bias = getComboCorrectionBias(state.augmentState);
  let tray = [...state.tray] as Tray;
  tray[slot] = null;
  const trayCompleted = tray.every(p => !p);
  const bonusActive = state.bonusTime.remainingMs > 0;
  if (!hard && !trayCompleted && !bonusActive && spreadBlockedTray(state, piece, row, col, outcome.settledBoard, tray)) {
    tray = ensureCompletableTray(outcome.settledBoard, tray, state.deck, bias, rng.random);
  }
  const refreshed = hard?.tray ?? (!trayCompleted ? tray : bonusActive
    ? createBonusTray(rng.random)
    : nextTray(outcome.settledBoard, state.deck, bias, rng.random));
  const bonusTime = advanceBonusPlacement(state.bonusTime, hard ? "hard" : "normal", refreshed);
  const bonusStarted = !bonusActive && bonusTime.remainingMs > 0;
  const nextTrayPieces = bonusStarted ? createBonusTray(rng.random) : refreshed;
  const augmentState = getNextAugmentStateAfterPlacement(state.augmentState, {
    cleared: outcome.cleared, trayCompleted, bonusActive,
  });

  const itemSlots = [...state.itemSlots] as ItemSlots;
  const step = getItemComboStep(augmentState);
  let earned = hard ? 0 : Math.floor(augmentState.combo / step) - Math.floor(state.augmentState.combo / step);
  let score = hard?.score ?? state.score + outcome.scoreGain;
  for (let i = 0; i < itemSlots.length && earned > 0; i++) {
    if (itemSlots[i]) continue;
    itemSlots[i] = getRandomItemType(rng.random);
    score += getAugmentLevel(augmentState, "item-gain-score") * ITEM_GAIN_SCORE;
    earned--;
  }

  const next: TurnState = {
    ...state, board: outcome.settledBoard, bombCells: outcome.bombCells,
    boostCells: outcome.boostCells, ghostCells: outcome.ghostCells,
    goldenCells: outcome.goldenCells, tray: nextTrayPieces, bonusTime,
    augmentState, itemSlots, score, rngState: rng.state(),
  };
  return {
    state: next, outcome, bonusStarted,
    resetComboStep: !bonusActive && trayCompleted && !state.augmentState.trayClearedLine && !outcome.cleared,
  };
}
