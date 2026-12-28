import { useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { completionId } from "../api/scores";
import {
  CHOICE_INTRO_MS,
  CLEAR_HIGHLIGHT_MS,
  CLEAR_LABEL_PULSE_MS,
  MAX_SNAP_DISTANCE,
} from "../constants/config";
import {
  DEFAULT_DECK,
  EMPTY_BOARD,
  getDeckPieces,
  PIECES,
} from "../mocks/gameData";
import {
  advanceAugmentSchedule,
  chooseAugment,
  createInitialAugmentState,
  getAugmentLevel,
  getTotalAugmentLevels,
  isAugmentLimitReached,
  shouldOfferAugmentChoice,
} from "../features/augments";
import {
  BONUS_PIECE,
  createBonusTimeState,
  restoreBonusSnapshot,
} from "../features/bonusTime";
import { CLEAR_TIER_LABEL, getClearTier } from "../features/clearFeedback";
import { GHOST_AUGMENT_INTERVAL } from "../features/ghosts";
import { specialFromId } from "../features/blockUnlockSync";
import { resolvePlacement } from "../features/resolvePlacement";
import {
  clearSavedGame,
  loadSavedGame,
  saveCurrentGame,
} from "../features/savedGame";
import {
  getLoadoutPieces,
  MAX_BASE_DECK,
  MAX_LOADOUT,
} from "../features/specialStash";
import { cloneBoard } from "../utils/boardUtils";
import { createPieceInstance } from "../utils/pieceUtils";
import {
  canPlace,
  getClosestPlacement,
  getPlacementDistanceSquared,
  hasMove,
} from "../utils/placement";
import {
  advanceClock,
  playTurn,
  revalidateRestoredTray,
  rewardChoices,
} from "../features/normalEngine";
import {
  applyNormalAction,
  findReplayMismatch,
  replayNormalGame,
  SPECIAL_CHOICE_COUNT,
  specialChoicesOf,
  startReplay,
  type NormalAction,
  type NormalActionInput,
  type NormalReplayLog,
  type NormalReplayState,
} from "../features/normalReplay";
import {
  getMyBestScores,
  saveGameScore,
  creditApi,
  CreditApiError,
  startNormalGame,
  type HardGame,
  type NormalGameStart,
} from "../api";
import {
  createGameRewardSession,
  type GameRewardSession,
} from "../features/gameReward";
import { useHardGameRequest } from "./useHardGameRequest";
import { useComboEffect } from "./useComboEffect";
import { useDeckBuilderState } from "./useDeckBuilderState";
import { useThemeAudio } from "./useThemeAudio";
import { useComboStep } from "./useComboStep";
import { useItemSystem } from "./useItemSystem";
import { usePieceSelection } from "./usePieceSelection";
import { usePulseLabel } from "./usePulseLabel";
import { useReducedMotion } from "./useReducedMotion";
import type { GameThemeId } from "../features/themes";
import {
  createBoardFeedback,
  getClearEffectDurationMs,
  getGameTheme,
  type BoardFeedback,
} from "../features/themes";
import {
  normalizeSpecialPieceGroups,
  placeSpecialPieceGroups,
} from "../features/themes";
import type {
  AugmentId,
  AugmentState,
  Board as BoardType,
  BonusTimeState,
  GameMode,
  ItemType,
  PieceInstance,
  PieceTemplate,
  SpecialMarks,
  SpecialPieceGroups,
  Tray,
} from "../types";
import type { Dispatch, SetStateAction } from "react";

const HARD_SCORE_MULTIPLIER = 2;
const HARD_COMBO_MULTIPLIER = 2;

export type GamePhase = "start" | "playing";

interface SpecialMarksSource {
  bombCells?: string[];
  boostCells?: string[];
  ghostCells?: string[];
  goldenCells?: string[];
}

function createSpecialMarks(source: SpecialMarksSource = {}): SpecialMarks {
  return {
    bomb: new Set(source.bombCells ?? []),
    boost: new Set(source.boostCells ?? []),
    ghost: new Set(source.ghostCells ?? []),
    golden: new Set(source.goldenCells ?? []),
  };
}

function resolveMarkUpdate(
  value: SetStateAction<Set<string>>,
  current: Set<string>,
): Set<string> {
  return typeof value === "function" ? value(current) : value;
}

export function useGameSession(
  isAuthenticated = false,
  themeId: GameThemeId = "theme_classic",
  userId?: string,
  onScoreSaved?: () => void,
) {
  const [initialGame] = useState(loadSavedGame);
  // 서버 검증용 일반모드 기록과 그 기록을 다시 실행한 상태. 하드모드나 기록 없이 저장된 판에서는 null.
  const replayRef = useRef<{
    log: NormalReplayLog;
    state: NormalReplayState;
  } | null>(null);
  const [gameMode, setGameMode] = useState<GameMode>(
    () => initialGame?.gameMode ?? "normal",
  );
  const [startFlow, setStartFlow] = useState<"mode" | "continue" | null>(null);
  const pendingContinueRef = useRef<ReturnType<typeof loadSavedGame>>(null);
  const [bonusTime, setBonusTime] = useState<BonusTimeState>(
    () => initialGame?.bonusTime ?? createBonusTimeState(),
  );
  const bonusTimeRef = useRef(bonusTime);
  const bonusTickRef = useRef<number | null>(null);
  // Set when bonus time hands back the regular tray, until it is checked against the board.
  const restoredTrayCheckRef = useRef(false);
  const [hardTimeRemainingMs, setHardTimeRemainingMs] = useState(0);
  const [hardTimeLimitMs, setHardTimeLimitMs] = useState(0);
  const hardTimeRef = useRef(0);
  const hardTickRef = useRef<number | null>(null);
  const placementLockRef = useRef(false);
  const scoreSavedRef = useRef(false);
  const hardGame = useRef<HardGame | null>(null);
  const hardRequest = useHardGameRequest();
  const [rewardSession, setRewardSession] = useState<GameRewardSession>();

  function updateBonusTime(next: BonusTimeState) {
    bonusTimeRef.current = next;
    setBonusTime(next);
  }

  // 상태를 바꾸기 전에 불러야 한다. bonusMs는 이 순간의 보너스 타임 남은 시간이다.
  function recordAction(input: NormalActionInput) {
    const replay = replayRef.current;
    if (!replay) return;
    const remaining = bonusTimeRef.current.remainingMs;
    const action = { ...input, bonusMs: remaining > 0 ? remaining : 0 } as NormalAction;
    const state = applyNormalAction(replay.state, action);
    if (!state) {
      // 화면 규칙과 검증 규칙이 어긋났다. 이 판은 검증할 수 없으므로 기록을 멈춘다.
      if (import.meta.env.DEV)
        console.error("일반모드 검증 기록이 화면과 어긋났습니다.", action);
      replayRef.current = null;
      return;
    }
    replayRef.current = {
      log: { ...replay.log, actions: [...replay.log.actions, action] },
      state,
    };
  }

  function updateHardTime(next: number) {
    const remaining = Math.max(0, next);
    hardTimeRef.current = remaining;
    setHardTimeRemainingMs(remaining);
  }

  function resetHardTimeLimit(nextLimit: number) {
    const limit = Math.max(0, nextLimit);
    setHardTimeLimitMs(limit);
    updateHardTime(limit);
  }

  const [board, setBoard] = useState<BoardType>(
    () => initialGame?.board ?? cloneBoard(EMPTY_BOARD),
  );
  const [specialPieceGroups, setSpecialPieceGroups] =
    useState<SpecialPieceGroups>(() => initialGame?.specialPieceGroups ?? {});
  const [deck, setDeck] = useState<string[]>(
    () => initialGame?.deck ?? DEFAULT_DECK,
  );
  const [specialPieces, setSpecialPieces] = useState<PieceTemplate[]>(
    () => initialGame?.specialPieces ?? [],
  );
  const [specialMarks, setSpecialMarks] = useState<SpecialMarks>(() =>
    createSpecialMarks(initialGame ?? undefined),
  );
  const {
    bomb: bombCells,
    boost: boostCells,
    ghost: ghostCells,
    golden: goldenCells,
  } = specialMarks;
  const setGhostCells = useCallback<Dispatch<SetStateAction<Set<string>>>>(
    (value) => {
      setSpecialMarks((current) => ({
        ...current,
        ghost: resolveMarkUpdate(value, current.ghost),
      }));
    },
    [],
  );
  const setGoldenCells = useCallback<Dispatch<SetStateAction<Set<string>>>>(
    (value) => {
      setSpecialMarks((current) => ({
        ...current,
        golden: resolveMarkUpdate(value, current.golden),
      }));
    },
    [],
  );
  const setBombCells = useCallback<Dispatch<SetStateAction<Set<string>>>>(
    (value) => {
      setSpecialMarks((current) => ({
        ...current,
        bomb: resolveMarkUpdate(value, current.bomb),
      }));
    },
    [],
  );
  const setBoostCells = useCallback<Dispatch<SetStateAction<Set<string>>>>(
    (value) => {
      setSpecialMarks((current) => ({
        ...current,
        boost: resolveMarkUpdate(value, current.boost),
      }));
    },
    [],
  );
  const deckPieces = useMemo<PieceTemplate[]>(
    () => [...getDeckPieces(deck), ...specialPieces],
    [deck, specialPieces],
  );
  const [rngState, setRngState] = useState(initialGame?.rngState ?? 0);
  const [tray, setTray] = useState<Tray>(() => initialGame?.tray ?? [null, null, null]);
  const [clearingCells, setClearingCells] = useState<Set<string>>(
    () => new Set(),
  );
  const [boardFeedback, setBoardFeedback] = useState<BoardFeedback | null>(
    null,
  );
  const feedbackSequence = useRef(0);
  const [score, setScore] = useState<number>(() => initialGame?.score ?? 0);
  const [databaseBestScores, setDatabaseBestScores] = useState({
    normalBestScore: 0,
    hardBestScore: 0,
  });
  const [augmentState, setAugmentState] = useState<AugmentState>(
    () => initialGame?.augmentState ?? createInitialAugmentState(),
  );
  const [augmentChoiceOpen, setAugmentChoiceOpen] = useState(false);
  const [rewardPiece, setRewardPiece] = useState<PieceInstance | null>(null);
  const [specialChoices, setSpecialChoices] = useState<PieceTemplate[] | null>(
    null,
  );
  const [specialsGranted, setSpecialsGranted] = useState<number>(
    () => initialGame?.specialsGranted ?? 0,
  );
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const navigate = useNavigate();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gamePhase, setGamePhase] = useState<GamePhase>("start");
  const {
    addBaseBlock,
    addSpecialToDeck,
    addSpecialToStash,
    availableBaseIds,
    baseLoadout,
    loadoutIds,
    randomizeDeck,
    removeBaseBlock,
    removeSpecialFromDeck,
    specialStash,
    unlockedBlocks,
    unlockSyncFailed,
    unlockBaseBlock,
  } = useDeckBuilderState(userId);
  const availableBaseSet = useMemo(
    () => new Set(availableBaseIds),
    [availableBaseIds],
  );
  const selectedBaseDeck = useMemo(
    () => baseLoadout.filter((id) => availableBaseSet.has(id)),
    [availableBaseSet, baseLoadout],
  );
  const canStartNewGame = selectedBaseDeck.length === MAX_BASE_DECK;
  const [autoUndoFlash, setAutoUndoFlash] = useState(false);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoUndoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audio = useThemeAudio(themeId, gamePhase === "playing");
  const comboStep = useComboStep();
  const reducedMotion = useReducedMotion();
  // 줄 제거 연출(테마 이펙트·제거 라벨)이 끝나는 시각. 증강 선택은 이 시각 이후에 연다.
  const clearEffectEndsAtRef = useRef(0);

  useEffect(() => {
    if (!isAuthenticated) {
      if (hardGame.current || hardRequest.pending.current) {
        resetHardGame();
        setGamePhase("start");
      }
      return;
    }
    void getMyBestScores()
      .then(setDatabaseBestScores)
      .catch(() =>
        setDatabaseBestScores({ normalBestScore: 0, hardBestScore: 0 }),
      );
  }, [isAuthenticated]);

  const availablePieces = tray.filter((p): p is PieceInstance => p !== null);
  const isClearing = clearingCells.size > 0;
  const isPlaying = gamePhase === "playing";
  const bonusActive = gameMode === "normal" && bonusTime.remainingMs > 0;
  const specialDue =
    Math.floor(getTotalAugmentLevels(augmentState) / GHOST_AUGMENT_INTERVAL) >
    specialsGranted;
  // Lock placement even while a clear effect is still playing. A final earned
  // special reward can still be claimed at the augment cap.
  const choiceDue =
    isPlaying &&
    gameMode === "normal" &&
    shouldOfferAugmentChoice(augmentState, score, bonusActive) &&
    (specialDue || !isAugmentLimitReached(augmentState));
  const selectionBlocked =
    choiceDue || augmentChoiceOpen || Boolean(rewardPiece) || Boolean(specialChoices);

  const {
    anchorCell,
    boardMetrics,
    boardRef,
    clearSelection,
    closestPlacementCell,
    cursorAnchorOffset,
    cursorPiece,
    cursorRef,
    cursorVisible,
    handlePieceSelect,
    handlePieceActivate,
    hoverCell,
    invalidPreview,
    previewCells,
    previewClearingCells,
    selectedPiece,
    setHoverCell,
  } = usePieceSelection({
    augmentChoiceOpen:
      selectionBlocked || settingsOpen || deckModalOpen || isClearing,
    availablePieces,
    board,
    isPlaying,
    onPlace: placePieceAt,
  });

  const comboEffectValue = useComboEffect(augmentState.combo);
  const {
    label: clearLabel,
    pulseId: clearLabelId,
    pulse: pulseClearLabel,
  } = usePulseLabel(CLEAR_LABEL_PULSE_MS);
  const scoringAugmentState = augmentState;
  const scoreMultiplier = gameMode === "hard" ? HARD_SCORE_MULTIPLIER : 1;
  const comboMultiplier = gameMode === "hard" ? HARD_COMBO_MULTIPLIER : 1;

  const previewGain = useMemo<number | null>(() => {
    if (!selectedPiece || !closestPlacementCell || invalidPreview) return null;
    return resolvePlacement({
      augmentState: scoringAugmentState,
      board,
      bombCells,
      boostCells,
      col: closestPlacementCell.col,
      ghostCells,
      goldenCells,
      piece: selectedPiece,
      row: closestPlacementCell.row,
      preview: true,
      scoreMultiplier,
      comboMultiplier,
    }).scoreGain;
  }, [
    augmentState,
    board,
    bombCells,
    boostCells,
    closestPlacementCell,
    ghostCells,
    goldenCells,
    invalidPreview,
    selectedPiece,
    scoreMultiplier,
    comboMultiplier,
  ]);

  const {
    applyReroll,
    autoUndo,
    canUndo,
    cancelReroll,
    gravityAnimating,
    handleItemClick,
    itemSlots,
    setItemSlots,
    rerollModalSlot,
    resetItems,
    restoreItems,
    saveUndoSnapshot,
    undoSnapshot,
  } = useItemSystem({
    rngState,
    setRngState,
    specialPieceGroups,
    setSpecialPieceGroups,
    augmentState,
    board,
    bombCells,
    boostCells,
    clearSelection,
    clearTimerRef,
    deckPieces: bonusTime.remainingMs > 0 ? [BONUS_PIECE] : deckPieces,
    bonusTime,
    restoreBonusTime: (saved, savedTray) => {
      const restored = restoreBonusSnapshot(
        bonusTimeRef.current,
        saved,
        savedTray,
      );
      updateBonusTime(restored.bonusTime);
      bonusTickRef.current = performance.now();
      return restored.tray;
    },
    ghostCells,
    goldenCells,
    initialGame,
    isClearing,
    score,
    setAugmentState,
    setBoard,
    setBombCells,
    setBoostCells,
    setClearingCells,
    setGhostCells,
    setGoldenCells,
    setScore,
    setTray,
    tray,
    onAction: recordAction,
  });

  const noMovesLeft =
    isPlaying &&
    !isClearing &&
    !gravityAnimating &&
    availablePieces.length > 0 &&
    !hasMove(board, availablePieces);
  const hardTimedOut =
    isPlaying &&
    gameMode === "hard" &&
    !isClearing &&
    hardTimeRemainingMs === 0;
  const gameOver =
    ((noMovesLeft && !canUndo) || hardTimedOut) &&
    !(
      gameMode === "hard" &&
      (hardRequest.state.pending || hardRequest.state.retry) &&
      !hardGame.current?.finished
    );

  // Bonus time keeps running while cleared lines animate; only gameplay pauses stop its clock.
  const bonusPaused =
    !isPlaying ||
    gameOver ||
    gravityAnimating ||
    selectionBlocked ||
    settingsOpen ||
    deckModalOpen ||
    rerollModalSlot !== null;

  useEffect(() => {
    if (!isPlaying || gameMode !== "hard" || gameOver || settingsOpen) {
      hardTickRef.current = null;
      return;
    }

    hardTickRef.current = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const previous = hardTickRef.current;
      hardTickRef.current = now;
      if (previous === null) return;

      const remaining = Math.max(0, hardTimeRef.current - (now - previous));
      updateHardTime(remaining);
      if (remaining === 0) clearSelection();
    }, 25);

    return () => {
      clearInterval(timer);
      hardTickRef.current = null;
    };
  }, [clearSelection, gameMode, gameOver, isPlaying, settingsOpen]);

  function tickBonusTime() {
    const now = performance.now();
    const previous = bonusTickRef.current;
    bonusTickRef.current = now;
    const current = bonusTimeRef.current;
    if (previous === null || current.remainingMs <= 0) return false;
    const tick = advanceClock(current, now - previous);
    updateBonusTime(tick.bonusTime);
    if (tick.restoredTray) {
      restoredTrayCheckRef.current = true;
      setTray(tick.restoredTray);
    }
    if (tick.expired) clearSelection();
    return tick.expired;
  }

  // The regular tray was solvable when it was drawn, but bonus placements changed the board
  // since. Recheck it once the board has settled (not mid-clear) and reroll it if stuck.
  useEffect(() => {
    if (!restoredTrayCheckRef.current || clearingCells.size) return;
    restoredTrayCheckRef.current = false;
    const revalidated = revalidateRestoredTray(
      board, tray, deckPieces, augmentState, rngState,
    );
    if (!revalidated) return;
    setTray(revalidated.tray);
    setRngState(revalidated.rngState);
    // Only the restore flag and the settled board decide when this runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tray, clearingCells]);

  useEffect(() => {
    if (bonusPaused || bonusTime.remainingMs <= 0) {
      bonusTickRef.current = null;
      return;
    }
    bonusTickRef.current = performance.now();
    const timer = setInterval(tickBonusTime, 25);
    return () => {
      clearInterval(timer);
      bonusTickRef.current = null;
    };
    // The interval reads the latest bonus state through its ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bonusPaused, bonusTime.remainingMs > 0]);

  useEffect(() => {
    if (!noMovesLeft || !canUndo) return;
    if (!autoUndo()) return;
    setBoardFeedback(null);
    setAutoUndoFlash(true);
    if (autoUndoTimerRef.current !== null)
      clearTimeout(autoUndoTimerRef.current);
    autoUndoTimerRef.current = setTimeout(() => setAutoUndoFlash(false), 1500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noMovesLeft, canUndo]);

  useEffect(() => {
    if (!isPlaying || isClearing) return;
    saveCurrentGame({
      rngState,
      gameMode,
      bonusTime,
      augmentState: scoringAugmentState,
      specialPieceGroups,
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
      replay: replayRef.current?.log ?? null,
    });
    const replay = replayRef.current;
    // 개발 중에는 화면 상태와 검증 기록을 다시 실행한 상태가 같은지 확인한다.
    // 보너스 타임 중에는 시계가 다음 동작 때 반영되므로 비교하지 않는다.
    if (
      import.meta.env.DEV &&
      gameMode === "normal" &&
      replay &&
      !gravityAnimating &&
      bonusTime.remainingMs <= 0 &&
      replay.state.bonusTime.remainingMs <= 0
    ) {
      const mismatch = findReplayMismatch(replay.state, {
        board, tray, score, rngState, itemSlots, augmentState,
        specialsGranted, deck, specialPieces,
        bombCells, boostCells, ghostCells, goldenCells,
      });
      if (mismatch.length)
        console.error("일반모드 검증 기록과 화면 상태가 다릅니다:", mismatch);
    }
  }, [
    gameMode,
    rngState,
    isClearing,
    bonusTime.placements,
    Math.ceil(bonusTime.remainingMs / 1000),
    augmentState,
    board,
    specialPieceGroups,
    bombCells,
    boostCells,
    deck,
    ghostCells,
    goldenCells,
    isPlaying,
    itemSlots,
    specialPieces,
    specialsGranted,
    score,
    tray,
    undoSnapshot,
  ]);

  useEffect(() => {
    if (gameOver) audio.play("gameOver");
  }, [gameOver]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isPlaying) {
      scoreSavedRef.current = false;
      return;
    }
    if (!gameOver || scoreSavedRef.current) return;

    scoreSavedRef.current = true;
    if (gameMode === "hard") {
      // 하드모드 최고점은 서버가 게임 종료 시 직접 기록한다. 화면 표시만 맞춘다.
      onScoreSaved?.();
      setDatabaseBestScores((current) => ({
        ...current,
        hardBestScore: Math.max(current.hardBestScore, score),
      }));
      return;
    }
    void saveGameScore(gameMode, score, completionId())
      .then((saved) => {
        onScoreSaved?.();
        setDatabaseBestScores((current) => ({
          ...current,
          normalBestScore: saved.bestScore,
        }));
      })
      .catch((error: unknown) => {
        console.error("게임 점수 저장 실패", error);
      });
  }, [gameMode, gameOver, isPlaying, score]);

  useEffect(() => {
    if (augmentChoiceOpen) audio.play("popup");
  }, [augmentChoiceOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (rewardPiece) audio.play("popup");
  }, [rewardPiece]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (specialChoices) audio.play("popup");
  }, [specialChoices]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (
      !choiceDue ||
      gameOver ||
      isClearing ||
      augmentChoiceOpen ||
      rewardPiece ||
      specialChoices
    )
      return;
    // Overlap the intro with the tail of long clears, keeping the original
    // selection time of max(remaining clear effect, intro duration).
    const effectRemainingMs =
      clearEffectEndsAtRef.current - performance.now();
    const timer = setTimeout(() => {
      if (bonusTimeRef.current.remainingMs > 0) return;
      if (specialDue) {
        // 기록 중인 판은 서버와 같은 후보를 보도록 검증 상태에서 후보를 만든다.
        setSpecialChoices(
          replayRef.current
            ? specialChoicesOf(replayRef.current.state)
            : rewardChoices(SPECIAL_CHOICE_COUNT, unlockedBlocks, rngState, specialsGranted),
        );
      } else {
        setAugmentChoiceOpen(true);
      }
    }, Math.max(0, effectRemainingMs - CHOICE_INTRO_MS));
    return () => clearTimeout(timer);
  }, [
    choiceDue,
    augmentChoiceOpen,
    gameOver,
    isClearing,
    rewardPiece,
    specialDue,
    specialChoices,
    specialsGranted,
    rngState,
    unlockedBlocks,
  ]);

  useEffect(
    () => () => {
      if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current);
      if (autoUndoTimerRef.current !== null)
        clearTimeout(autoUndoTimerRef.current);
    },
    [],
  );

  function clearGameState() {
    if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current);
    if (autoUndoTimerRef.current !== null)
      clearTimeout(autoUndoTimerRef.current);
    clearTimerRef.current = null;
    autoUndoTimerRef.current = null;
    setAutoUndoFlash(false);
    updateBonusTime(createBonusTimeState());
    resetHardTimeLimit(0);
    hardTickRef.current = null;
    bonusTickRef.current = null;
    restoredTrayCheckRef.current = false;
    setBoard(cloneBoard(EMPTY_BOARD));
    setSpecialPieceGroups({});
    setSpecialPieces([]);
    setSpecialMarks(createSpecialMarks());
    setTray([null, null, null]);
    clearSelection();
    setClearingCells(new Set());
    setBoardFeedback(null);
    setScore(0);
    setAugmentState(createInitialAugmentState());
    setAugmentChoiceOpen(false);
    setRewardPiece(null);
    setSpecialChoices(null);
    setSpecialsGranted(0);
    setDeckModalOpen(false);
    setSettingsOpen(false);
    resetItems();
    comboStep.reset();
  }

  // 하드모드는 서버가 준 트레이로, 일반모드는 서버가 발급한 시드와 시작 정보로 시작한다.
  function resetGame(
    deckIds: string[],
    carriedSpecials: PieceTemplate[],
    origin: { hardTray: Tray } | { normal: NormalGameStart },
  ) {
    clearGameState();
    setSpecialPieces(carriedSpecials);
    if ("hardTray" in origin) {
      replayRef.current = null;
      setTray(origin.hardTray);
      setRngState(0);
      return;
    }
    const { normal } = origin;
    replayRef.current = startReplay(
      {
        seed: normal.seed,
        deck: [...deckIds],
        specials: carriedSpecials,
        unlocked: [...normal.unlocked],
      },
      normal.gameId,
    );
    setTray(replayRef.current.state.tray);
    setRngState(replayRef.current.state.rngState);
  }

  function resetHardGame() {
    replayRef.current = null;
    hardGame.current = null;
    setRewardSession(undefined);
    hardRequest.reset();
  }

  function applyHardClock(game: HardGame) {
    hardGame.current = game;
    resetHardTimeLimit(game.turnLimitMs);
    updateHardTime(game.remainingMs);
    hardTickRef.current = performance.now();
  }

  function serverTray(game: HardGame, remaining?: Tray): Tray {
    return game.tray.map((id, index) => {
      if (id === null) return null;
      const current = remaining?.[index];
      if (current?.id === id) return current;
      const template = PIECES.find((piece) => piece.id === id);
      if (!template)
        throw new CreditApiError("CREDIT_INVALID_RESPONSE", 200, true);
      return createPieceInstance(template);
    }) as Tray;
  }

  function openGame(
    start: { mode: "hard"; server: HardGame } | { mode: "normal"; normal: NormalGameStart },
  ) {
    // 로컬 보관함의 좌표 대신 서버가 확인한 ID로 블록 모양을 복원한다.
    const carried = start.mode === "normal" ? start.normal.specials.map((id) => {
      const piece = specialFromId(id);
      if (!piece) throw new Error("지원하지 않는 특수블록입니다.");
      return piece;
    }) : [];
    setStartFlow(null);
    setGameMode(start.mode);
    scoreSavedRef.current = false;
    const gameDeck =
      start.mode === "hard" ? PIECES.map((piece) => piece.id) : start.normal.deck;
    setDeck(gameDeck);
    if (start.mode === "hard") {
      resetGame(gameDeck, [], { hardTray: serverTray(start.server) });
    } else {
      resetGame(gameDeck, carried, { normal: start.normal });
    }
    const server = start.mode === "hard" ? start.server : undefined;
    if (server) {
      applyHardClock(server);
      setRewardSession(
        createGameRewardSession(
          { gameId: server.gameId, mode: "hard" },
          async (gameId) => {
            await creditApi.finishHardGame(gameId);
            return creditApi.claimGameReward(gameId);
          },
        ),
      );
    }
    setGamePhase("playing");
  }

  function startGame(mode: GameMode = gameMode) {
    if (hardRequest.pending.current) return;
    if (mode === "hard") {
      hardRequest.run(
        creditApi.startHardGame,
        (server) => openGame({ mode: "hard", server }),
        "하드모드를 시작하지 못했습니다. 다시 시도해 주세요.",
      );
    } else {
      resetHardGame();
      if (!canStartNewGame) {
        setStartFlow(null);
        navigate("/deck");
        return;
      }
      // 서버가 시드를 발급하고 덱이 계정에 해금된 블록인지 확인한 뒤에 시작한다.
      const specials = getLoadoutPieces(specialStash, loadoutIds).map(
        (piece) => piece.id,
      );
      hardRequest.run(
        () => startNormalGame(selectedBaseDeck, specials),
        (normal) => openGame({ mode: "normal", normal }),
        "일반모드를 시작하지 못했습니다. 다시 시도해 주세요.",
      );
    }
  }

  function selectGameMode(mode: GameMode) {
    audio.resume();
    const saved = mode === "normal" ? loadSavedGame() : null;
    if (
      saved &&
      saved.gameMode === "normal" &&
      saved.tray.some(Boolean) &&
      hasMove(
        saved.board,
        saved.tray.filter((piece): piece is PieceInstance => piece !== null),
      )
    ) {
      pendingContinueRef.current = saved;
      setStartFlow("continue");
      return;
    }
    pendingContinueRef.current = null;
    startGame(mode);
  }

  function continueGame() {
    const saved = pendingContinueRef.current;
    if (!saved || saved.gameMode !== "normal") return;
    resetHardGame();
    clearGameState();
    setGameMode("normal");
    setBoard(saved.board);
    setSpecialPieceGroups(saved.specialPieceGroups);
    setDeck(saved.deck);
    setSpecialPieces(saved.specialPieces);
    setSpecialMarks(createSpecialMarks(saved));
    setTray(saved.tray);
    setRngState(saved.rngState ?? 0);
    setScore(saved.score);
    setAugmentState(saved.augmentState);
    setSpecialsGranted(saved.specialsGranted);
    updateBonusTime(saved.bonusTime);
    restoreItems(saved);
    const replayed = saved.replay ? replayNormalGame(saved.replay) : null;
    replayRef.current =
      saved.replay && replayed?.ok
        ? { log: saved.replay, state: replayed.state }
        : null;
    pendingContinueRef.current = null;
    setStartFlow(null);
    setBoardFeedback(null);
    setGamePhase("playing");
  }

  function quitGame() {
    if (hardRequest.pending.current) return;
    if (gameMode === "normal")
      void saveGameScore(gameMode, score).catch(() => undefined);
    resetHardGame();
    clearGameState();
    setGamePhase("start");
    if (gameMode === "normal") clearSavedGame();
  }

  function goHomeFromSettings() {
    if (hardRequest.pending.current) return;
    if (gameMode === "normal")
      void saveGameScore(gameMode, score).catch(() => undefined);
    resetHardGame();
    setSettingsOpen(false);
    clearSelection();
    setGamePhase("start");
  }

  function changeSettings(open: boolean) {
    const server = hardGame.current;
    if (!server || gameOver) {
      setSettingsOpen(open);
      return;
    }
    if (hardRequest.pending.current || hardRequest.state.retry) return;
    hardRequest.run(
      () => creditApi.setHardGamePaused(server.gameId, open),
      (next) => {
        applyHardClock(next);
        setSettingsOpen(open && !next.finished);
      },
      "하드모드 일시 정지 상태를 변경하지 못했습니다.",
    );
  }

  function placePieceAt(piece: PieceInstance, row: number, col: number) {
    if (
      !isPlaying ||
      selectionBlocked ||
      settingsOpen ||
      deckModalOpen ||
      rerollModalSlot !== null ||
      isClearing ||
      gravityAnimating ||
      !tray.some((entry) => entry?.uid === piece.uid) ||
      !canPlace(board, piece, row, col)
    )
      return;
    if (gameMode === "hard") {
      const server = hardGame.current;
      if (
        !server ||
        hardTimeRef.current === 0 ||
        hardRequest.pending.current ||
        hardRequest.state.retry
      )
        return;
      const slot = tray.findIndex((entry) => entry?.uid === piece.uid);
      const move = { moveNumber: server.moveNumber, slot, row, col };
      audio.resume();
      clearSelection();
      hardRequest.run(
        () => creditApi.placeHardPiece(server.gameId, move),
        (next) => {
          if (next.moveNumber === server.moveNumber + 1) {
            const remaining = tray.map((entry) =>
              entry?.uid === piece.uid ? null : entry,
            ) as Tray;
            const nextTray = serverTray(next, remaining);
            applyPlacement(piece, row, col, next, nextTray);
          } else {
            applyHardClock(next);
          }
        },
        "블록 배치 결과를 확인하지 못했습니다.",
        piece.uid,
      );
      return;
    }

    if (placementLockRef.current) return;
    if (tickBonusTime()) return;
    placementLockRef.current = true;
    queueMicrotask(() => {
      placementLockRef.current = false;
    });
    applyPlacement(piece, row, col);
  }

  function applyPlacement(
    piece: PieceInstance,
    row: number,
    col: number,
    server?: HardGame,
    confirmedTray?: Tray,
  ) {
    audio.resume();
    audio.play("placement", { color: piece.color });

    const slot = tray.findIndex((p) => p?.uid === piece.uid);
    const turn = playTurn({
      board, bombCells, boostCells, ghostCells, goldenCells, augmentState,
      tray, deck: deckPieces, bonusTime: bonusTimeRef.current, score,
      itemSlots, rngState, scoreMultiplier, comboMultiplier,
    }, { slot, row, col },
    server && confirmedTray ? { score: server.score, tray: confirmedTray } : undefined);
    if (!turn) return;
    if (!server) recordAction({ type: "place", slot, row, col });
    const { outcome, state: next } = turn;
    const feedback = createBoardFeedback(
      ++feedbackSequence.current,
      piece,
      row,
      col,
      outcome.displayBoard,
      outcome.clearingCells,
      outcome.cleared,
    );
    audio.play("clear", {
      cleared: outcome.cleared,
      removedCells: outcome.clearingCells.size,
      cells: feedback.cleared,
      comboStep: comboStep.advance(outcome.cleared),
    });
    setBoardFeedback(feedback);
    const clearTier = getClearTier(outcome.cleared);
    if (clearTier) pulseClearLabel(CLEAR_TIER_LABEL[clearTier]);
    const clearEffectMs = Math.max(
      reducedMotion
        ? 0
        : getClearEffectDurationMs(
            getGameTheme(themeId).effects,
            feedback.cleared.length,
            outcome.cleared,
          ),
      clearTier ? CLEAR_LABEL_PULSE_MS : 0,
    );
    if (clearEffectMs > 0) {
      clearEffectEndsAtRef.current = Math.max(
        clearEffectEndsAtRef.current,
        performance.now() + clearEffectMs,
      );
    }

    setBoard(outcome.displayBoard);
    const nextGroups = placeSpecialPieceGroups(
      board,
      specialPieceGroups,
      piece,
      row,
      col,
      outcome.displayBoard,
    );
    setSpecialPieceGroups(nextGroups);
    setClearingCells(outcome.clearingCells);
    setScore(next.score);
    setSpecialMarks({
      bomb: outcome.bombCells,
      boost: outcome.boostCells,
      ghost: outcome.ghostCells,
      golden: outcome.goldenCells,
    });

    saveUndoSnapshot();
    if (turn.resetComboStep) comboStep.reset();
    updateBonusTime(next.bonusTime);
    if (server) applyHardClock(server);
    if (turn.bonusStarted) bonusTickRef.current = performance.now();
    setAugmentState(next.augmentState);
    setTray(next.tray);
    setItemSlots(next.itemSlots);
    setRngState(next.rngState);
    clearSelection();

    if (outcome.clearingCells.size) {
      if (clearTimerRef.current !== null) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => {
        setBoard(outcome.settledBoard);
        setSpecialPieceGroups(
          normalizeSpecialPieceGroups(outcome.settledBoard, nextGroups),
        );
        setClearingCells(new Set());
      }, CLEAR_HIGHLIGHT_MS);
    }
  }

  function handleCellClick(row: number, col: number) {
    if (selectionBlocked || !selectedPiece) return;
    const targetCell = anchorCell
      ? { row: row - anchorCell[0], col: col - anchorCell[1] }
      : { row, col };
    const closest = getClosestPlacement(board, selectedPiece, targetCell);
    if (!closest) return;
    if (
      getPlacementDistanceSquared(targetCell, closest) >
      MAX_SNAP_DISTANCE ** 2
    )
      return;
    placePieceAt(selectedPiece, closest.row, closest.col);
  }

  function handleAugmentChoose(augmentId: AugmentId) {
    recordAction({ type: "augment", id: augmentId });
    setAugmentState((current) => chooseAugment(current, augmentId, score));
    setAugmentChoiceOpen(false);
  }

  function handleSpecialChoose(template: PieceTemplate) {
    recordAction({
      type: "special",
      index: specialChoices?.indexOf(template) ?? -1,
    });
    if (template.special) {
      setSpecialPieces((current) => [...current, template]);
      addSpecialToStash(template);
    } else {
      unlockBaseBlock(template.id);
      setDeck((current) => [...current, template.id]);
    }
    setRewardPiece(createPieceInstance(template));
    setSpecialChoices(null);
    setSpecialsGranted((count) => count + 1);
    setAugmentState((current) => advanceAugmentSchedule(current, score));
  }

  const databaseBest =
    gameMode === "hard"
      ? databaseBestScores.hardBestScore
      : databaseBestScores.normalBestScore;
  // 플레이 중 현재 점수가 DB 최고 기록을 넘으면 즉시 화면에 반영한다.
  // DB 값은 게임 종료 시 저장 응답으로 갱신된다.
  const best = isPlaying ? Math.max(databaseBest, score) : databaseBest;
  const normalBest = databaseBestScores.normalBestScore;

  function buildPlayScreenProps() {
    return {
      themeId,
      augmentState,
      autoUndoFlash,
      bonusTime,
      gameMode,
      hardTimeRemainingMs,
      hardTimeLimitMs,
      hardRequest: hardRequest.state,
      rewardSession,
      best,
      board: {
        specialPieceGroups,
        feedback: boardFeedback,
        board,
        boardMetrics,
        boardRef,
        clearLabel,
        clearLabelId,
        clearingCells,
        cursorAnchorOffset,
        cursorPiece,
        cursorRef,
        cursorVisible,
        handleCellClick,
        hoverCell,
        invalidPreview,
        previewCells,
        previewClearingCells,
        selectedPiece,
        setHoverCell,
      },
      comboEffectValue,
      gameOver,
      gravityAnimating,
      handleItemClick: (item: ItemType | null, index: number) => {
        if (bonusPaused || tickBonusTime()) return;
        setBoardFeedback(null);
        handleItemClick(item, index);
      },
      isClearing,
      itemSlots,
      onOpenDeckModal: () => {
        audio.resume();
        setDeckModalOpen(true);
      },
      previewGain,
      score,
      modals: {
        rngState,
        augmentChoiceOpen,
        deckModalOpen,
        deckPieces,
        rerollPieces: bonusTime.remainingMs > 0 ? [BONUS_PIECE] : deckPieces,
        handleAugmentChoose,
        handleSpecialChoose,
        onCloseDeckModal: () => setDeckModalOpen(false),
        onConfirmReward: () => setRewardPiece(null),
        onGameOverGoHome: () => {
          resetHardGame();
          setGamePhase("start");
        },
        onGameOverRestart: () => startGame(),
        rewardPiece,
        rerollLevel: getAugmentLevel(augmentState, "reroll-power"),
        rerollModalSlot,
        specialChoices,
        applyReroll,
        cancelReroll,
      },
      settings: {
        open: settingsOpen,
        onClose: () => changeSettings(false),
        onGoHome: goHomeFromSettings,
        onQuit: quitGame,
        onToggle: () => {
          audio.resume();
          changeSettings(!settingsOpen);
        },
      },
      tray: {
        selectionBlocked,
        clearSelection,
        handlePieceSelect,
        handlePieceActivate,
        pieces: tray,
        selectedPiece,
      },
      undoSnapshot,
    };
  }

  function buildStartScreenProps() {
    return {
      availableBaseIds,
      baseLoadout,
      best: normalBest,
      canStartNewGame,
      loadoutIds,
      startFlow,
      unlockSyncFailed,
      hardRequest: hardRequest.state,
      onModeSelect: selectGameMode,
      onCloseStartFlow: () => {
        if (hardRequest.pending.current) return;
        hardRequest.reset();
        setStartFlow(null);
      },
      onStartFresh: () => {
        audio.resume();
        startGame("normal");
      },
      maxBase: MAX_BASE_DECK,
      maxSpecial: MAX_LOADOUT,
      score,
      stash: specialStash,
      onAddBase: addBaseBlock,
      onAddSpecial: addSpecialToDeck,
      onCloseDeck: () => navigate("/", { replace: true }),
      onContinue: () => {
        audio.resume();
        continueGame();
      },
      onNewGame: () => {
        audio.resume();
        setStartFlow("mode");
      },
      onOpenDeck: () => {
        audio.resume();
        navigate("/deck");
      },
      onRemoveBase: removeBaseBlock,
      onRemoveSpecial: removeSpecialFromDeck,
      onRandomizeDeck: randomizeDeck,
    };
  }

  return {
    gamePhase,
    playScreenProps: buildPlayScreenProps(),
    startScreenProps: buildStartScreenProps(),
  };
}

export type GameSessionResult = ReturnType<typeof useGameSession>;
