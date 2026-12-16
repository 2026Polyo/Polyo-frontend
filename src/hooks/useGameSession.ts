import { useNavigate } from "react-router-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AUGMENT_CHOICE_DELAY_MS,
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
  getComboCorrectionBias,
  getNextAugmentStateAfterPlacement,
  getTotalAugmentLevels,
  isAugmentLimitReached,
  shouldOfferAugmentChoice,
} from "../features/augments";
import {
  BONUS_PIECE,
  advanceBonusPlacement,
  createBonusTimeState,
  createBonusTray,
  elapseBonusTime,
  restoreBonusSnapshot,
} from "../features/bonusTime";
import { CLEAR_TIER_LABEL, getClearTier } from "../features/clearFeedback";
import { GHOST_AUGMENT_INTERVAL } from "../features/ghosts";
import { resolvePlacement } from "../features/resolvePlacement";
import {
  clearSavedGame,
  loadSavedGame,
  saveCurrentGame,
} from "../features/savedGame";
import { createRewardChoices } from "../mocks/specials";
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
import { nextTray } from "../utils/tray";
import {
  getMyBestScores,
  saveGameScore,
  creditApi,
  CreditApiError,
  type HardGame,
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

const SPECIAL_CHOICE_COUNT = 3;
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
) {
  const [initialGame] = useState(loadSavedGame);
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
  const [tray, setTray] = useState<Tray>(
    () =>
      initialGame?.tray ??
      nextTray(initialGame?.board ?? EMPTY_BOARD, [
        ...getDeckPieces(initialGame?.deck ?? DEFAULT_DECK),
        ...(initialGame?.specialPieces ?? []),
      ]),
  );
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
    unlockBaseBlock,
  } = useDeckBuilderState();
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
  const selectionBlocked =
    augmentChoiceOpen || Boolean(rewardPiece) || Boolean(specialChoices);

  const {
    anchorCell,
    boardMetrics,
    boardRef,
    clearSelection,
    closestPlacementCell,
    cursorAnchorOffset,
    cursorPiece,
    cursorPoint,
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
    rerollModalSlot,
    resetItems,
    restoreItems,
    saveUndoSnapshot,
    undoSnapshot,
  } = useItemSystem({
    enabled: gameMode === "normal",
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

  const bonusActive = gameMode === "normal" && bonusTime.remainingMs > 0;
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
    const { remainingMs } = elapseBonusTime(current, now - previous);
    if (remainingMs === 0) {
      if (current.regularTray) setTray(current.regularTray);
      updateBonusTime({ ...current, remainingMs: 0, regularTray: null });
      clearSelection();
      return true;
    }
    updateBonusTime({ ...current, remainingMs });
    return false;
  }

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
    if (!isPlaying) return;
    saveCurrentGame({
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
    });
  }, [
    gameMode,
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
    void saveGameScore(gameMode, score)
      .then((saved) => {
        setDatabaseBestScores((current) =>
          gameMode === "normal"
            ? { ...current, normalBestScore: saved.bestScore }
            : { ...current, hardBestScore: saved.bestScore },
        );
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
      gameMode !== "normal" ||
      !isPlaying ||
      gameOver ||
      isClearing ||
      augmentChoiceOpen ||
      rewardPiece ||
      specialChoices
    )
      return;
    if (!shouldOfferAugmentChoice(augmentState, score, bonusActive)) return;
    const specialDue =
      Math.floor(getTotalAugmentLevels(augmentState) / GHOST_AUGMENT_INTERVAL) >
      specialsGranted;
    // Growth cap: past the total augment budget, only a special reward already earned
    // by the last augments is still handed out; otherwise no choice window opens.
    if (!specialDue && isAugmentLimitReached(augmentState)) return;
    clearSelection();
    const effectRemainingMs =
      clearEffectEndsAtRef.current - performance.now();
    const timer = setTimeout(() => {
      if (bonusTimeRef.current.remainingMs > 0) return;
      if (specialDue) {
        setSpecialChoices(
          createRewardChoices(SPECIAL_CHOICE_COUNT, unlockedBlocks),
        );
      } else {
        setAugmentChoiceOpen(true);
      }
    }, Math.max(AUGMENT_CHOICE_DELAY_MS, effectRemainingMs));
    return () => clearTimeout(timer);
  }, [
    bonusActive,
    augmentChoiceOpen,
    augmentState,
    clearSelection,
    gameOver,
    gameMode,
    isClearing,
    isPlaying,
    rewardPiece,
    score,
    specialChoices,
    specialsGranted,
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

  function resetGame(
    deckIds: string[],
    carriedSpecials: PieceTemplate[],
    serverTray?: Tray,
  ) {
    clearGameState();
    setSpecialPieces(carriedSpecials);
    setTray(
      serverTray ??
        nextTray(EMPTY_BOARD, [...getDeckPieces(deckIds), ...carriedSpecials]),
    );
  }

  function resetHardGame() {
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

  function openGame(mode: GameMode, server?: HardGame) {
    const initialTray = server && serverTray(server);
    setStartFlow(null);
    if (mode === "normal" && !canStartNewGame) {
      navigate("/deck");
      return;
    }

    setGameMode(mode);
    scoreSavedRef.current = false;
    const gameDeck =
      mode === "hard" ? PIECES.map((piece) => piece.id) : selectedBaseDeck;
    setDeck(gameDeck);
    resetGame(
      gameDeck,
      mode === "hard" ? [] : getLoadoutPieces(specialStash, loadoutIds),
      initialTray,
    );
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
        (server) => openGame("hard", server),
        "하드모드를 시작하지 못했습니다. 다시 시도해 주세요.",
      );
    } else {
      resetHardGame();
      openGame(mode);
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
    setScore(saved.score);
    setAugmentState(saved.augmentState);
    setSpecialsGranted(saved.specialsGranted);
    updateBonusTime(saved.bonusTime);
    restoreItems(saved);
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
            clearSelection();
          }
        },
        "블록 배치 결과를 확인하지 못했습니다.",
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

    const outcome = resolvePlacement({
      augmentState: scoringAugmentState,
      board,
      bombCells,
      boostCells,
      col,
      ghostCells,
      goldenCells,
      piece,
      row,
      scoreMultiplier,
      comboMultiplier,
    });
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
    setScore((current) => server?.score ?? current + outcome.scoreGain);
    setSpecialMarks({
      bomb: outcome.bombCells,
      boost: outcome.boostCells,
      ghost: outcome.ghostCells,
      golden: outcome.goldenCells,
    });

    const updatedTray = tray.map((p) =>
      p?.uid === piece.uid ? null : p,
    ) as Tray;
    const trayCompleted = updatedTray.every((p) => !p);
    const trayClearedLine = augmentState.trayClearedLine || outcome.cleared > 0;
    const previousBonus = bonusTimeRef.current;
    const isBonusPlacement = previousBonus.remainingMs > 0;
    if (!isBonusPlacement && trayCompleted && !trayClearedLine) comboStep.reset();
    const refreshedTray =
      confirmedTray ??
      (trayCompleted
        ? previousBonus.remainingMs > 0
          ? createBonusTray()
          : nextTray(
              outcome.settledBoard,
              deckPieces,
              getComboCorrectionBias(augmentState),
            )
        : updatedTray);
    saveUndoSnapshot();
    const nextBonus = advanceBonusPlacement(
      previousBonus,
      gameMode,
      refreshedTray,
    );
    const bonusStarted =
      previousBonus.remainingMs === 0 && nextBonus.remainingMs > 0;
    updateBonusTime(nextBonus);
    if (server) applyHardClock(server);
    if (bonusStarted) bonusTickRef.current = performance.now();
    setAugmentState((current) =>
      getNextAugmentStateAfterPlacement(current, {
        cleared: outcome.cleared,
        trayCompleted,
        bonusActive: isBonusPlacement,
      }),
    );
    setTray(bonusStarted ? createBonusTray() : refreshedTray);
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
    setAugmentState((current) => chooseAugment(current, augmentId, score));
    setAugmentChoiceOpen(false);
  }

  function handleSpecialChoose(template: PieceTemplate) {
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
        cursorPoint,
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
