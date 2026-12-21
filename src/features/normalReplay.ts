import { getDeckPieces, EMPTY_BOARD } from "../mocks/gameData";
import type {
  AugmentId, ItemSlots, PieceTemplate, SavedGame, Tray, UndoSnapshot,
} from "../types";
import { cloneBoard, simulateGravity } from "../utils/boardUtils";
import { hasMove } from "../utils/placement";
import {
  deckPieceInstances, rerollCandidates, rerollOnePiece, rerollSlots,
} from "../utils/tray";
import {
  advanceAugmentSchedule, chooseAugment, createInitialAugmentState, getAugmentLevel,
  getComboCorrectionBias, getRerollCount, getRerollReplacementMode, getSavedAugmentState,
  getTotalAugmentLevels, isAugmentLimitReached, shouldOfferAugmentChoice,
} from "./augments";
import { BONUS_PIECE, createBonusTimeState, restoreBonusSnapshot } from "./bonusTime";
import { GHOST_AUGMENT_INTERVAL } from "./ghosts";
import { createEmptyItemSlots, ITEM_USE_SCORE } from "./items";
import {
  advanceClock, augmentChoices, createStream, playTurn, revalidateRestoredTray,
  rewardChoices, startNormal, type TurnState,
} from "./normalEngine";

/*
 * 일반모드 한 판을 "시작 정보 + 동작 목록"으로 다시 실행하는 순수 리듀서.
 * 화면 연출(지우기 애니메이션, 중력 프레임, 테마 장식)은 다루지 않고 점수에 영향을 주는 상태만 다룬다.
 * 서버(Java)는 이 파일과 같은 규칙으로 기록을 재현해 점수를 검증한다. 규칙을 바꾸면 서버도 함께 바꿔야 한다.
 */

export const SPECIAL_CHOICE_COUNT = 3;
export const REROLL_CANDIDATE_COUNT = 3;
export const REPLAY_VERSION = 1;

export interface NormalSetup {
  seed: number;
  /** 기본 블록 덱 id. */
  deck: string[];
  /** 보관함에서 들고 들어온 특수블록. */
  specials: PieceTemplate[];
  /** 기본 덱 외에 해금된 기본 블록 id. 특수블록 보상 후보를 정한다. */
  unlocked: string[];
}

/**
 * 모든 동작은 그 순간의 보너스 타임 남은 시간(bonusMs)을 함께 남긴다.
 * 보너스 타임이 진행 중이 아니면 무시되고, 진행 중이면 이전 값보다 커질 수 없다. 0이면 그때 끝난 것으로 본다.
 */
export type NormalAction =
  | { type: "place"; slot: number; row: number; col: number; bonusMs: number }
  | { type: "augment"; id: AugmentId; bonusMs: number }
  | { type: "special"; index: number; bonusMs: number }
  | { type: "undo"; item: number; bonusMs: number }
  /** slots: 고른 트레이 칸(고른 순서), picks: 칸마다 고른 후보 번호(직접 고르는 리롤에서만). */
  | { type: "reroll"; item: number; slots: number[]; picks: number[]; bonusMs: number }
  | { type: "gravity"; item: number; bonusMs: number };

export interface RerollSelection {
  slots: number[];
  picks: number[];
}

/** 기록할 때는 bonusMs를 기록하는 쪽(게임 세션)이 채운다. */
export type NormalActionInput = NormalAction extends infer A
  ? A extends NormalAction ? Omit<A, "bonusMs"> : never
  : never;

export interface NormalReplayLog {
  version: number;
  /** 서버가 발급한 게임 id. 서버 시드 없이 시작한 판(검증 불가)에는 없다. */
  gameId?: string;
  setup: NormalSetup;
  actions: NormalAction[];
}

export interface NormalReplayState extends TurnState {
  deckIds: string[];
  specialPieces: PieceTemplate[];
  specialsGranted: number;
  undoSnapshot: UndoSnapshot | null;
  unlocked: string[];
}

function deckOf(deckIds: string[], specialPieces: PieceTemplate[]): PieceTemplate[] {
  return [...getDeckPieces(deckIds), ...specialPieces];
}

export function createNormalGame(setup: NormalSetup): NormalReplayState {
  const deck = deckOf(setup.deck, setup.specials);
  const { tray, rngState } = startNormal(setup.seed, deck);
  return {
    board: cloneBoard(EMPTY_BOARD),
    bombCells: new Set(), boostCells: new Set(), ghostCells: new Set(), goldenCells: new Set(),
    augmentState: createInitialAugmentState(),
    tray, deck, bonusTime: createBonusTimeState(), itemSlots: createEmptyItemSlots(),
    score: 0, rngState, scoreMultiplier: 1, comboMultiplier: 1,
    deckIds: [...setup.deck], specialPieces: [...setup.specials], specialsGranted: 0,
    undoSnapshot: null, unlocked: [...setup.unlocked],
  };
}

export function isSpecialChoiceDue(state: NormalReplayState): boolean {
  return Math.floor(getTotalAugmentLevels(state.augmentState) / GHOST_AUGMENT_INTERVAL) > state.specialsGranted;
}

/** 증강 또는 특수블록 선택이 열려 있어야 하는 상태. 이때는 배치와 아이템 사용이 막힌다. */
export function isChoiceDue(state: NormalReplayState): boolean {
  return shouldOfferAugmentChoice(state.augmentState, state.score, state.bonusTime.remainingMs > 0) &&
    (isSpecialChoiceDue(state) || !isAugmentLimitReached(state.augmentState));
}

export function canUseUndo(state: NormalReplayState): boolean {
  return state.undoSnapshot !== null && state.itemSlots.includes("undo");
}

export function isNormalGameOver(state: NormalReplayState): boolean {
  const pieces = state.tray.filter((piece) => piece !== null);
  return pieces.length > 0 && !hasMove(state.board, pieces) && !canUseUndo(state);
}

/** 보너스 타임 시계를 기록된 값으로 맞춘다. 끝났으면 원래 트레이를 돌려주고 막혀 있으면 다시 뽑는다. */
function applyBonusClock(state: NormalReplayState, bonusMs: number): NormalReplayState | null {
  const remaining = state.bonusTime.remainingMs;
  if (remaining <= 0) return state;
  if (!Number.isFinite(bonusMs) || bonusMs < 0 || bonusMs > remaining) return null;
  // 뺄셈으로 맞추면 부동소수 오차가 생기므로 남은 시간은 기록된 값을 그대로 쓴다.
  if (bonusMs > 0) return { ...state, bonusTime: { ...state.bonusTime, remainingMs: bonusMs } };
  const tick = advanceClock(state.bonusTime, remaining);
  let next: NormalReplayState = { ...state, bonusTime: tick.bonusTime };
  if (tick.restoredTray) {
    next = { ...next, tray: tick.restoredTray };
    const revalidated = revalidateRestoredTray(next.board, next.tray, next.deck, next.augmentState, next.rngState);
    if (revalidated) next = { ...next, ...revalidated };
  }
  return next;
}

function useItemSlot(state: NormalReplayState, item: number): NormalReplayState {
  const itemSlots = state.itemSlots.map((entry, index) => (index === item ? null : entry)) as ItemSlots;
  return { ...state, itemSlots };
}

/** 아이템을 쓴 뒤의 증강 보너스. 판단은 아이템을 쓰기 전 증강 상태로 한다. */
function onItemUsed(next: NormalReplayState, before: NormalReplayState): NormalReplayState {
  const useLevel = getAugmentLevel(before.augmentState, "item-use-score");
  const chain = getAugmentLevel(before.augmentState, "item-chain") > 0;
  return {
    ...next,
    score: next.score + useLevel * ITEM_USE_SCORE,
    augmentState: chain ? { ...next.augmentState, itemChainPending: true } : next.augmentState,
  };
}

function snapshotOf(state: NormalReplayState): UndoSnapshot {
  return {
    bonusTime: state.bonusTime,
    augmentState: state.augmentState,
    board: cloneBoard(state.board),
    bombCells: [...state.bombCells],
    boostCells: [...state.boostCells],
    ghostCells: [...state.ghostCells],
    goldenCells: [...state.goldenCells],
    score: state.score,
    tray: state.tray,
  };
}

function place(state: NormalReplayState, slot: number, row: number, col: number): NormalReplayState | null {
  const turn = playTurn(state, { slot, row, col });
  if (!turn) return null;
  return { ...state, ...turn.state, undoSnapshot: snapshotOf(state) };
}

function undo(state: NormalReplayState, item: number): NormalReplayState | null {
  const snapshot = state.undoSnapshot;
  if (!snapshot || state.itemSlots[item] !== "undo") return null;
  const restored = snapshot.bonusTime
    ? restoreBonusSnapshot(state.bonusTime, snapshot.bonusTime, snapshot.tray)
    : { bonusTime: state.bonusTime, tray: snapshot.tray };
  const next: NormalReplayState = {
    ...useItemSlot(state, item),
    augmentState: getSavedAugmentState(snapshot as unknown as SavedGame),
    board: cloneBoard(snapshot.board),
    bombCells: new Set(snapshot.bombCells ?? []),
    boostCells: new Set(snapshot.boostCells ?? []),
    ghostCells: new Set(snapshot.ghostCells ?? []),
    goldenCells: new Set(snapshot.goldenCells ?? []),
    score: snapshot.score,
    tray: restored.tray,
    bonusTime: restored.bonusTime,
    undoSnapshot: null,
  };
  return onItemUsed(next, state);
}

function reroll(
  state: NormalReplayState, item: number, slots: number[], picks: number[],
): NormalReplayState | null {
  if (state.itemSlots[item] !== "reroll" || !state.tray.some(Boolean)) return null;
  const pieces = state.bonusTime.remainingMs > 0 ? [BONUS_PIECE] : state.deck;
  const bias = getComboCorrectionBias(state.augmentState);
  const level = getAugmentLevel(state.augmentState, "reroll-power");
  const rng = createStream(state.rngState);
  let tray: Tray;

  if (level <= 0) {
    if (slots.length || picks.length) return null;
    tray = rerollOnePiece(state.board, state.tray, pieces, rng.random, bias);
  } else {
    const filled = state.tray.flatMap((piece, index) => (piece ? [index] : []));
    const count = Math.min(getRerollCount(level), filled.length);
    if (slots.length !== count || new Set(slots).size !== count || slots.some((slot) => !filled.includes(slot))) {
      return null;
    }
    const mode = getRerollReplacementMode(level);
    if (mode === "random") {
      if (picks.length) return null;
      tray = rerollSlots(state.board, state.tray, slots, pieces, rng.random, bias);
    } else {
      if (picks.length !== slots.length) return null;
      const next = [...state.tray] as Tray;
      for (let i = 0; i < slots.length; i++) {
        const options = mode === "deck"
          ? deckPieceInstances(pieces, rng.random)
          : rerollCandidates(REROLL_CANDIDATE_COUNT, pieces, rng.random, bias);
        const picked = options[picks[i]];
        if (!Number.isInteger(picks[i]) || !picked) return null;
        next[slots[i]] = picked;
      }
      tray = next;
    }
  }
  return onItemUsed({ ...useItemSlot(state, item), tray, rngState: rng.state() }, state);
}

function gravity(state: NormalReplayState, item: number): NormalReplayState | null {
  if (state.itemSlots[item] !== "gravity") return null;
  const { frames, finalBoard, moved } = simulateGravity(state.board);
  if (!frames.length) return null;
  const remap = (cells: Set<string>) =>
    new Set([...cells].flatMap((key) => (moved.has(key) ? [moved.get(key)!] : [])));
  return onItemUsed({
    ...useItemSlot(state, item),
    board: finalBoard,
    bombCells: remap(state.bombCells),
    boostCells: remap(state.boostCells),
    ghostCells: remap(state.ghostCells),
    goldenCells: remap(state.goldenCells),
  }, state);
}

function chooseAugmentAction(state: NormalReplayState, id: AugmentId): NormalReplayState | null {
  if (!isChoiceDue(state) || isSpecialChoiceDue(state)) return null;
  if (!augmentChoices(state.augmentState, state.rngState).some((choice) => choice.id === id)) return null;
  return { ...state, augmentState: chooseAugment(state.augmentState, id, state.score) };
}

/** 특수블록 보상 후보. 화면과 서버가 같은 후보를 보도록 이 함수로만 만든다. */
export function specialChoicesOf(state: NormalReplayState): PieceTemplate[] {
  return rewardChoices(SPECIAL_CHOICE_COUNT, state.unlocked, state.rngState, state.specialsGranted);
}

function chooseSpecial(state: NormalReplayState, index: number): NormalReplayState | null {
  if (!isChoiceDue(state) || !isSpecialChoiceDue(state)) return null;
  const template = specialChoicesOf(state)[index];
  if (!Number.isInteger(index) || !template) return null;
  const specialPieces = template.special ? [...state.specialPieces, template] : state.specialPieces;
  const deckIds = template.special ? state.deckIds : [...state.deckIds, template.id];
  const unlocked = template.special ? state.unlocked : [...state.unlocked, template.id];
  return {
    ...state, specialPieces, deckIds, unlocked,
    deck: deckOf(deckIds, specialPieces),
    specialsGranted: state.specialsGranted + 1,
    augmentState: advanceAugmentSchedule(state.augmentState, state.score),
  };
}

/** 동작 하나를 적용한다. 규칙상 할 수 없는 동작이면 null. */
export function applyNormalAction(state: NormalReplayState, action: NormalAction): NormalReplayState | null {
  const clocked = applyBonusClock(state, action.bonusMs);
  if (!clocked) return null;
  const choosing = action.type === "augment" || action.type === "special";
  if (!choosing && isChoiceDue(clocked)) return null;
  switch (action.type) {
    case "place": return place(clocked, action.slot, action.row, action.col);
    case "augment": return chooseAugmentAction(clocked, action.id);
    case "special": return chooseSpecial(clocked, action.index);
    case "undo": return undo(clocked, action.item);
    case "reroll": return reroll(clocked, action.item, action.slots, action.picks);
    case "gravity": return gravity(clocked, action.item);
    default: return null;
  }
}

export function startReplay(
  setup: NormalSetup, gameId?: string,
): { log: NormalReplayLog; state: NormalReplayState } {
  const log: NormalReplayLog = { version: REPLAY_VERSION, setup, actions: [] };
  if (gameId) log.gameId = gameId;
  return { log, state: createNormalGame(setup) };
}

/** 화면이 들고 있는 상태 중 검증 규칙과 맞아야 하는 값. 개발 중 어긋남을 찾는 데 쓴다. */
export interface ObservedNormalState {
  board: unknown;
  tray: unknown;
  score: number;
  rngState: number;
  itemSlots: unknown;
  augmentState: unknown;
  specialsGranted: number;
  deck: string[];
  specialPieces: unknown;
  bombCells: Set<string>;
  boostCells: Set<string>;
  ghostCells: Set<string>;
  goldenCells: Set<string>;
}

/** 어긋난 항목 이름 목록. 모두 맞으면 빈 배열. */
export function findReplayMismatch(expected: NormalReplayState, observed: ObservedNormalState): string[] {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const marks = (cells: Set<string>) => [...cells].sort();
  const pairs: [string, unknown, unknown][] = [
    ["board", expected.board, observed.board],
    ["tray", expected.tray, observed.tray],
    ["score", expected.score, observed.score],
    ["rngState", expected.rngState, observed.rngState],
    ["itemSlots", expected.itemSlots, observed.itemSlots],
    ["augmentState", expected.augmentState, observed.augmentState],
    ["specialsGranted", expected.specialsGranted, observed.specialsGranted],
    ["deck", expected.deckIds, observed.deck],
    ["specialPieces", expected.specialPieces, observed.specialPieces],
    ["bombCells", marks(expected.bombCells), marks(observed.bombCells)],
    ["boostCells", marks(expected.boostCells), marks(observed.boostCells)],
    ["ghostCells", marks(expected.ghostCells), marks(observed.ghostCells)],
    ["goldenCells", marks(expected.goldenCells), marks(observed.goldenCells)],
  ];
  return pairs.filter(([, a, b]) => !same(a, b)).map(([name]) => name);
}

/** 저장된 기록의 모양만 확인한다. 내용이 규칙에 맞는지는 replayNormalGame이 판단한다. */
export function isNormalReplayLog(value: unknown): value is NormalReplayLog {
  if (!value || typeof value !== "object") return false;
  const log = value as Partial<NormalReplayLog>;
  const setup = log.setup as Partial<NormalSetup> | undefined;
  return log.version === REPLAY_VERSION &&
    (log.gameId === undefined || typeof log.gameId === "string") &&
    Array.isArray(log.actions) &&
    log.actions.every((action) => action && typeof action === "object" && typeof action.type === "string") &&
    !!setup && Number.isInteger(setup.seed) &&
    Array.isArray(setup.deck) && Array.isArray(setup.specials) && Array.isArray(setup.unlocked);
}

export type ReplayResult =
  | { ok: true; state: NormalReplayState }
  | { ok: false; failedAt: number; state: NormalReplayState };

export function replayNormalGame(log: NormalReplayLog): ReplayResult {
  let state = createNormalGame(log.setup);
  for (let index = 0; index < log.actions.length; index++) {
    const next = applyNormalAction(state, log.actions[index]);
    if (!next) return { ok: false, failedAt: index, state };
    state = next;
  }
  return { ok: true, state };
}
