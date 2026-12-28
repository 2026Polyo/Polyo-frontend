import { getSavedBonusTime } from "./bonusTime";
import { SAVED_GAME_KEY } from "../constants/config";
import {
  DEFAULT_DECK,
  isValidDeck,
  normalizePieceId,
  SIZE,
} from "../mocks/gameData";
import { getSavedAugmentState } from "./augments";
import { getSavedItemState, type SavedItemState } from "./items";
import { isValidSpecialPiece } from "../mocks/specials";
import { cloneBoard } from "../utils/boardUtils";
import { normalizeSpecialPieceGroups } from "./themes/specialAppearance";
import { isNormalReplayLog, type NormalReplayLog } from "./normalReplay";
import type {
  AugmentState,
  BonusTimeState,
  GameMode,
  Board,
  ItemSlots,
  PieceInstance,
  PieceTemplate,
  SavedGame,
  SpecialPieceGroups,
  Tray,
  UndoSnapshot,
} from "../types";

export interface LoadedGame extends SavedItemState {
  gameMode: GameMode;
  rngState?: number;
  bonusTime: BonusTimeState;
  specialPieceGroups: SpecialPieceGroups;
  augmentState: AugmentState;
  board: Board;
  bombCells: string[];
  boostCells: string[];
  deck: string[];
  ghostCells: string[];
  goldenCells: string[];
  score: number;
  specialPieces: PieceTemplate[];
  specialsGranted: number;
  tray: Tray;
  /** 서버 검증용 기록. 기록 기능 전에 저장된 판에는 없다. */
  replay: NormalReplayLog | null;
}

export interface CurrentGameSnapshot {
  gameMode: GameMode;
  rngState?: number;
  bonusTime: BonusTimeState;
  specialPieceGroups?: SpecialPieceGroups;
  augmentState: AugmentState;
  board: Board;
  bombCells: Set<string>;
  boostCells: Set<string>;
  deck: string[];
  ghostCells: Set<string>;
  goldenCells: Set<string>;
  itemSlots: ItemSlots;
  score: number;
  specialPieces: PieceTemplate[];
  specialsGranted: number;
  tray: Tray;
  undoSnapshot: UndoSnapshot | null;
  replay?: NormalReplayLog | null;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((key): key is string => typeof key === "string")
    : [];
}

function normalizeSavedDeck(deck: string[]): string[] {
  return deck
    .map((id) => normalizePieceId(id))
    .filter((id): id is string => typeof id === "string");
}

export function isValidBoard(board: unknown): board is Board {
  return (
    Array.isArray(board) &&
    board.length === SIZE &&
    board.every((row) => Array.isArray(row) && row.length === SIZE)
  );
}

function isValidPiece(piece: unknown): piece is PieceInstance {
  return (
    piece !== null &&
    typeof piece === "object" &&
    typeof (piece as PieceInstance).uid === "string" &&
    typeof (piece as PieceInstance).id === "string" &&
    typeof (piece as PieceInstance).color === "string" &&
    Array.isArray((piece as PieceInstance).cells) &&
    (piece as PieceInstance).cells.every(
      (cell) =>
        Array.isArray(cell) &&
        cell.length === 2 &&
        Number.isInteger(cell[0]) &&
        Number.isInteger(cell[1]),
    )
  );
}

export function isValidTray(tray: unknown): tray is Tray {
  return (
    Array.isArray(tray) &&
    tray.length === 3 &&
    tray.every((piece) => piece === null || isValidPiece(piece))
  );
}

function savedGameKey(userId: string) {
  return `${SAVED_GAME_KEY}:user:${userId}`;
}

export function loadSavedGame(userId: string): LoadedGame | null {
  try {
    const raw = localStorage.getItem(savedGameKey(userId));
    const savedGame = raw ? (JSON.parse(raw) as SavedGame) : null;
    if (
      !savedGame ||
      savedGame.gameMode === "hard" ||
      !isValidBoard(savedGame.board) ||
      !isValidTray(savedGame.tray)
    ) {
      return null;
    }

    return {
      gameMode: "normal",
      rngState: typeof savedGame.rngState === "number" ? savedGame.rngState >>> 0 : 0,
      bonusTime: getSavedBonusTime(savedGame.bonusTime, isValidTray),
      augmentState: getSavedAugmentState(savedGame),
      board: cloneBoard(savedGame.board as Board),
      specialPieceGroups: normalizeSpecialPieceGroups(
        savedGame.board as Board,
        savedGame.specialPieceGroups,
      ),
      bombCells: toStringArray(savedGame.bombCells),
      boostCells: toStringArray(savedGame.boostCells),
      deck: isValidDeck(savedGame.deck)
        ? normalizeSavedDeck(savedGame.deck)
        : DEFAULT_DECK,
      ghostCells: toStringArray(savedGame.ghostCells),
      goldenCells: toStringArray(savedGame.goldenCells),
      score: Number.isFinite(savedGame.score) ? (savedGame.score as number) : 0,
      specialPieces: Array.isArray(savedGame.specialPieces)
        ? ((savedGame.specialPieces as unknown[]).filter(
            isValidSpecialPiece,
          ) as PieceTemplate[])
        : [],
      specialsGranted: Number.isFinite(savedGame.specialsGranted)
        ? Math.max(0, savedGame.specialsGranted as number)
        : 0,
      tray: savedGame.tray as Tray,
      replay: isNormalReplayLog(savedGame.replay) ? savedGame.replay : null,
      ...getSavedItemState(savedGame, { isValidBoard, isValidTray }),
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(userId: string): void {
  try {
    localStorage.removeItem(savedGameKey(userId));
  } catch {
    // Continue ending the session when storage is unavailable.
  }
}

export function saveCurrentGame(userId: string, {
  gameMode,
  rngState,
  bonusTime,
  specialPieceGroups,
  augmentState,
  board,
  bombCells,
  boostCells,
  deck,
  ghostCells,
  goldenCells,
  itemSlots,
  score,
  specialPieces,
  specialsGranted,
  tray,
  undoSnapshot,
  replay,
}: CurrentGameSnapshot): void {
  if (gameMode !== "normal") return;
  try {
    localStorage.setItem(
      savedGameKey(userId),
      JSON.stringify({
        gameMode,
        rngState,
        bonusTime,
        augmentState,
        board,
        specialPieceGroups: normalizeSpecialPieceGroups(
          board,
          specialPieceGroups,
        ),
        bombCells: [...bombCells],
        boostCells: [...boostCells],
        deck,
        ghostCells: [...ghostCells],
        goldenCells: [...goldenCells],
        itemSlots,
        score,
        specialPieces,
        specialsGranted,
        tray,
        undoSnapshot,
        replay: replay ?? null,
      }),
    );
  } catch {
    // Continue without persistence when storage is unavailable or full.
  }
}
