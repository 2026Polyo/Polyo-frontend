import { createStream } from "../features/normalEngine";
import type { NormalActionInput, RerollSelection } from "../features/normalReplay";
import { useEffect, useRef, useState } from "react";
import {
  getAugmentLevel,
  getComboCorrectionBias,
  getSavedAugmentState,
} from "../features/augments";
import {
  createEmptyItemSlots,
  GRAVITY_FRAME_MS,
  ITEM_USE_SCORE,
  type SavedItemState,
} from "../features/items";
import { cloneBoard, simulateGravity } from "../utils/boardUtils";
import {
  moveSpecialPieceGroups,
  normalizeSpecialPieceGroups,
} from "../features/themes";
import { rerollOnePiece } from "../utils/tray";
import type {
  AugmentState,
  Board,
  BonusTimeState,
  ItemSlots,
  ItemType,
  PieceTemplate,
  SavedGame,
  SpecialPieceGroups,
  Tray,
  UndoSnapshot,
} from "../types";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

interface UseItemSystemArgs {
  rngState: number;
  setRngState: (state: number) => void;
  bonusTime: BonusTimeState;
  restoreBonusTime: (state: BonusTimeState, tray: Tray) => Tray;
  specialPieceGroups: SpecialPieceGroups;
  setSpecialPieceGroups: Dispatch<SetStateAction<SpecialPieceGroups>>;
  augmentState: AugmentState;
  board: Board;
  bombCells: Set<string>;
  boostCells: Set<string>;
  clearSelection: () => void;
  clearTimerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  deckPieces: PieceTemplate[];
  ghostCells: Set<string>;
  goldenCells: Set<string>;
  initialGame: (SavedItemState & { score?: number }) | null;
  isClearing: boolean;
  score: number;
  setBoard: Dispatch<SetStateAction<Board>>;
  setAugmentState: Dispatch<SetStateAction<AugmentState>>;
  setBombCells: Dispatch<SetStateAction<Set<string>>>;
  setBoostCells: Dispatch<SetStateAction<Set<string>>>;
  setClearingCells: Dispatch<SetStateAction<Set<string>>>;
  setGhostCells: Dispatch<SetStateAction<Set<string>>>;
  setGoldenCells: Dispatch<SetStateAction<Set<string>>>;
  setScore: Dispatch<SetStateAction<number>>;
  setTray: Dispatch<SetStateAction<Tray>>;
  tray: Tray;
  /** 아이템 사용을 서버 검증 기록에 남긴다. 상태를 바꾸기 전에 부른다. */
  onAction?: (action: NormalActionInput) => void;
}

export function useItemSystem({
  rngState,
  setRngState,
  bonusTime,
  restoreBonusTime,
  specialPieceGroups,
  setSpecialPieceGroups,
  augmentState,
  board,
  bombCells,
  boostCells,
  clearSelection,
  clearTimerRef,
  deckPieces,
  ghostCells,
  goldenCells,
  initialGame,
  isClearing,
  score,
  setBoard,
  setAugmentState,
  setBombCells,
  setBoostCells,
  setClearingCells,
  setGhostCells,
  setGoldenCells,
  setScore,
  setTray,
  tray,
  onAction,
}: UseItemSystemArgs) {
  const [itemSlots, setItemSlots] = useState<ItemSlots>(
    () => initialGame?.itemSlots ?? createEmptyItemSlots(),
  );
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(
    () => initialGame?.undoSnapshot ?? null,
  );
  const [rerollModalSlot, setRerollModalSlot] = useState<number | null>(null);
  const [gravityAnimating, setGravityAnimating] = useState(false);
  const gravityTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (gravityTimerRef.current !== null)
        clearInterval(gravityTimerRef.current);
    },
    [],
  );

  function clearItemSlot(slotIndex: number) {
    setItemSlots(
      (current) =>
        current.map((item, index) =>
          index === slotIndex ? null : item,
        ) as ItemSlots,
    );
  }

  function resetItems() {
    if (gravityTimerRef.current !== null)
      clearInterval(gravityTimerRef.current);
    gravityTimerRef.current = null;
    setGravityAnimating(false);
    setItemSlots(createEmptyItemSlots());
    setUndoSnapshot(null);
    setRerollModalSlot(null);
  }

  function restoreItems(
    saved: SavedItemState & { augmentState: AugmentState },
  ) {
    setItemSlots(saved.itemSlots);
    setUndoSnapshot(saved.undoSnapshot);
  }

  function saveUndoSnapshot() {
    setUndoSnapshot({
      bonusTime,
      augmentState,
      board: cloneBoard(board),
      specialPieceGroups: { ...specialPieceGroups },
      bombCells: [...bombCells],
      boostCells: [...boostCells],
      ghostCells: [...ghostCells],
      goldenCells: [...goldenCells],
      score,
      tray,
    });
  }

  function onItemUsed() {
    const useLevel = getAugmentLevel(augmentState, "item-use-score");
    if (useLevel > 0)
      setScore((current) => current + useLevel * ITEM_USE_SCORE);
    if (getAugmentLevel(augmentState, "item-chain") > 0) {
      setAugmentState((current) => ({ ...current, itemChainPending: true }));
    }
  }

  function handleUndo(slotIndex: number) {
    if (isClearing || !undoSnapshot || itemSlots[slotIndex] !== "undo") return;
    onAction?.({ type: "undo", item: slotIndex });

    if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current);
    setAugmentState(getSavedAugmentState(undoSnapshot as unknown as SavedGame));
    setBoard(cloneBoard(undoSnapshot.board));
    setTray(
      undoSnapshot.bonusTime
        ? restoreBonusTime(undoSnapshot.bonusTime, undoSnapshot.tray)
        : undoSnapshot.tray,
    );
    setSpecialPieceGroups(
      normalizeSpecialPieceGroups(
        undoSnapshot.board,
        undoSnapshot.specialPieceGroups,
      ),
    );
    setScore(undoSnapshot.score);
    setGhostCells(new Set(undoSnapshot.ghostCells ?? []));
    setGoldenCells(new Set(undoSnapshot.goldenCells ?? []));
    setBombCells(new Set(undoSnapshot.bombCells ?? []));
    setBoostCells(new Set(undoSnapshot.boostCells ?? []));
    setClearingCells(new Set());
    clearItemSlot(slotIndex);
    setUndoSnapshot(null);
    clearSelection();
    onItemUsed();
  }

  const canUndo =
    !isClearing && undoSnapshot !== null && itemSlots.includes("undo");

  function autoUndo(): boolean {
    if (!canUndo) return false;
    const slotIndex = itemSlots.findIndex((item) => item === "undo");
    if (slotIndex === -1) return false;
    handleUndo(slotIndex);
    return true;
  }

  function handleReroll(slotIndex: number) {
    if (isClearing || itemSlots[slotIndex] !== "reroll" || !tray.some(Boolean))
      return;

    const rerollLevel = getAugmentLevel(augmentState, "reroll-power");
    if (rerollLevel <= 0) {
      onAction?.({ type: "reroll", item: slotIndex, slots: [], picks: [] });
      const rng = createStream(rngState);
      setTray(
        rerollOnePiece(
          board,
          tray,
          deckPieces,
          rng.random,
          getComboCorrectionBias(augmentState),
        ),
      );
      setRngState(rng.state());
      clearItemSlot(slotIndex);
      clearSelection();
      onItemUsed();
      return;
    }

    clearSelection();
    setRerollModalSlot(slotIndex);
  }

  function applyReroll(
    nextTrayPieces: Tray,
    nextState: number,
    selection: RerollSelection,
  ) {
    if (rerollModalSlot !== null)
      onAction?.({ type: "reroll", item: rerollModalSlot, ...selection });
    setRngState(nextState);
    setTray(nextTrayPieces);
    if (rerollModalSlot !== null) {
      clearItemSlot(rerollModalSlot);
      onItemUsed();
    }
    setRerollModalSlot(null);
  }

  function cancelReroll() {
    setRerollModalSlot(null);
  }

  function handleGravity(slotIndex: number) {
    if (isClearing || gravityAnimating || itemSlots[slotIndex] !== "gravity")
      return;

    const { frames, frameMoves, finalBoard, moved } = simulateGravity(board);
    if (!frames.length) return;
    onAction?.({ type: "gravity", item: slotIndex });

    clearSelection();
    clearItemSlot(slotIndex);
    onItemUsed();
    setGravityAnimating(true);

    let frameIndex = 0;
    if (gravityTimerRef.current !== null)
      clearInterval(gravityTimerRef.current);
    gravityTimerRef.current = setInterval(() => {
      if (frameIndex < frames.length) {
        setBoard(frames[frameIndex]);
        setSpecialPieceGroups(
          moveSpecialPieceGroups(specialPieceGroups, frameMoves[frameIndex]),
        );
        frameIndex += 1;
        return;
      }

      if (gravityTimerRef.current !== null)
        clearInterval(gravityTimerRef.current);
      gravityTimerRef.current = null;

      const remap = (cells: Set<string>) =>
        new Set(
          [...cells].flatMap((key) =>
            moved.has(key) ? [moved.get(key)!] : [],
          ),
        );
      setBoard(finalBoard);
      setSpecialPieceGroups(moveSpecialPieceGroups(specialPieceGroups, moved));
      setGhostCells(remap);
      setGoldenCells(remap);
      setBombCells(remap);
      setBoostCells(remap);
      setGravityAnimating(false);
    }, GRAVITY_FRAME_MS);
  }

  function handleItemClick(item: ItemType | null, slotIndex: number) {
    if (gravityAnimating) return;

    if (item === "undo") {
      handleUndo(slotIndex);
      return;
    }

    if (item === "reroll") {
      handleReroll(slotIndex);
      return;
    }

    if (item === "gravity") {
      handleGravity(slotIndex);
    }
  }

  return {
    setItemSlots,
    applyReroll,
    autoUndo,
    canUndo,
    cancelReroll,
    gravityAnimating,
    handleItemClick,
    itemSlots,
    rerollModalSlot,
    resetItems,
    restoreItems,
    saveUndoSnapshot,
    undoSnapshot,
  };
}
