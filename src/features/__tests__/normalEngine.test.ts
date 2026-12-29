import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DECK, EMPTY_BOARD, getDeckPieces } from "../../mocks/gameData";
import { cloneBoard } from "../../utils/boardUtils";
import { chooseAugment, createInitialAugmentState } from "../augments";
import { BONUS_DURATION_MS, BONUS_PIECE, BONUS_PLACEMENT_TARGET, createBonusTimeState } from "../bonusTime";
import { createEmptyItemSlots, ITEM_GAIN_SCORE } from "../items";
import {
  advanceClock, augmentChoices, playTurn, revalidateRestoredTray, rewardChoices, startNormal, type TurnState,
} from "../normalEngine";
import { loadSavedGame, saveCurrentGame } from "../savedGame";
import { createPieceInstance } from "../../utils/pieceUtils";
import type { PieceTemplate, Tray } from "../../types";

function initial(seed = 123, deck = [BONUS_PIECE]): TurnState {
  return {
    ...startNormal(seed, deck), deck, board: cloneBoard(EMPTY_BOARD),
    augmentState: createInitialAugmentState(), bonusTime: createBonusTimeState(),
    score: 0, itemSlots: createEmptyItemSlots(),
    bombCells: new Set(), boostCells: new Set(), ghostCells: new Set(), goldenCells: new Set(),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("normal turns", () => {
  it("replays a sequence through tray refreshes without ambient randomness or time", () => {
    vi.spyOn(Math, "random").mockImplementation(() => { throw Error("ambient random"); });
    vi.spyOn(Date, "now").mockImplementation(() => { throw Error("wall clock"); });
    function run(seed: number) {
      let state = initial(seed);
      for (let col = 0; col < 8; col++) {
        state = playTurn(state, { slot: col % 3, row: 0, col })!.state;
      }
      return [state, augmentChoices(state.augmentState, state.rngState),
        rewardChoices(5, DEFAULT_DECK, state.rngState, 1)];
    }
    expect(run(17)).toEqual(run(17));
    expect(run(17)).not.toEqual(run(42));
  });

  it("restores the stream and next tray through the actual save format", () => {
    let raw = "";
    vi.stubGlobal("localStorage", {
      setItem: (_key: string, value: string) => { raw = value; },
      getItem: () => raw,
    });
    const state = initial(89, getDeckPieces(DEFAULT_DECK));
    state.tray = [null, null, state.tray[2]];
    saveCurrentGame("alice", { ...state, gameMode: "normal", deck: DEFAULT_DECK,
      specialPieces: [], specialsGranted: 0, undoSnapshot: null });
    const saved = loadSavedGame("alice")!;
    const move = { slot: 2, row: 0, col: 0 };
    const resumed = playTurn({ ...state, tray: saved.tray, rngState: saved.rngState!,
      board: saved.board, deck: getDeckPieces(saved.deck) }, move);
    expect(resumed).not.toBeNull();
    expect(resumed).toEqual(playTurn(state, move));
  });

  it("awards one combo item and its score atomically without mutating input", () => {
    const state = initial();
    state.augmentState = chooseAugment(state.augmentState, "item-gain-score", 0);
    state.augmentState.combo = 9;
    state.board[0].fill("red", 1);
    const move = { slot: 0, row: 0, col: 0 };
    const turn = playTurn(state, move)!;
    expect(turn.state.itemSlots.filter(Boolean)).toHaveLength(1);
    expect(turn.state.score).toBe(turn.outcome.scoreGain + ITEM_GAIN_SCORE);
    expect(state.itemSlots).toEqual(createEmptyItemSlots());
    expect(playTurn(state, move)).toEqual(turn);
    expect(playTurn(turn.state, move)).toBeNull();
  });

  it("restores the regular tray exactly when supplied bonus time runs out", () => {
    const state = initial();
    state.bonusTime.placements = BONUS_PLACEMENT_TARGET - 1;
    const turn = playTurn(state, { slot: 0, row: 0, col: 0 })!;
    expect(turn.bonusStarted).toBe(true);
    const tick = advanceClock(turn.state.bonusTime, BONUS_DURATION_MS - 1);
    expect(tick.expired).toBe(false);
    expect(advanceClock(tick.bonusTime, 1).restoredTray).toEqual([null, ...state.tray.slice(1)]);
  });

  describe("tray rechecks", () => {
    const DOMINO = { id: "test-domino", cells: [[0, 0], [0, 1]] } as PieceTemplate;
    // Every cell filled except (0,0)–(0,2) plus one isolated hole per row and column,
    // so no line is ever complete and no clear can open up space.
    function blockedBoard() {
      const board = EMPTY_BOARD.map(row => row.map(() => "red" as string | null));
      [[0, 0], [0, 1], [0, 2], [0, 6], [1, 5], [2, 7], [3, 4], [4, 0], [5, 2], [6, 1], [7, 3]].forEach(([r, c]) => { board[r][c] = null; });
      return board;
    }
    function spreadState(spreadLevel: number): TurnState {
      const state = initial();
      state.board = blockedBoard();
      state.tray = [createPieceInstance(BONUS_PIECE), createPieceInstance(DOMINO), null];
      state.augmentState = {
        ...state.augmentState,
        levels: { ...state.augmentState.levels, "spread-fill": spreadLevel },
      };
      return state;
    }

    it("rerolls the rest of the tray when spread-fill blocked it", () => {
      // Level 25 always triggers: the monomino at (0,0) spreads into (0,1), leaving (0,2) alone.
      const turn = playTurn(spreadState(25), { slot: 0, row: 0, col: 0 })!;
      expect(turn.outcome.extraCells).toBe(1);
      expect(turn.state.tray[0]).toBeNull();
      expect(turn.state.tray[1]?.id).toBe(BONUS_PIECE.id);
      expect(turn.state.tray[2]).toBeNull();
    });

    it("leaves the tray alone without spread or when the player blocked it", () => {
      const noSpread = playTurn(spreadState(0), { slot: 0, row: 0, col: 1 })!;
      expect(noSpread.state.tray[1]?.id).toBe(DOMINO.id);
      // At (0,1) the domino is stuck even without the spread, so it is not rescued.
      const selfBlocked = playTurn(spreadState(25), { slot: 0, row: 0, col: 1 })!;
      expect(selfBlocked.outcome.extraCells).toBe(2);
      expect(selfBlocked.state.tray[1]?.id).toBe(DOMINO.id);
    });

    it("rerolls a restored regular tray only when bonus placements blocked it", () => {
      const augmentState = createInitialAugmentState();
      const open = [null, createPieceInstance(DOMINO), null] as Tray;
      expect(revalidateRestoredTray(blockedBoard(), open, [BONUS_PIECE], augmentState, 5)).toBeNull();

      const board = blockedBoard();
      board[0][1] = "red"; // a bonus monomino split the only domino space
      const result = revalidateRestoredTray(board, open, [BONUS_PIECE], augmentState, 5)!;
      expect(result.tray[1]?.id).toBe(BONUS_PIECE.id);
      expect(result.tray[0]).toBeNull();
      expect(result.rngState).not.toBe(5);
      expect(revalidateRestoredTray(board, open, [BONUS_PIECE], augmentState, 5)).toEqual(result);
    });
  });

  it("preserves the server tray and score in hard mode", () => {
    const state = initial();
    const hard = { tray: initial(56).tray, score: 800 };
    const turn = playTurn(state, { slot: 0, row: 0, col: 0 }, hard)!;
    expect(turn.state).toMatchObject(hard);
    expect(turn.state.bonusTime.placements).toBe(0);
  });
});
