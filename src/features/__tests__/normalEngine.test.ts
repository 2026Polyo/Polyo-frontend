import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DECK, EMPTY_BOARD, getDeckPieces } from "../../mocks/gameData";
import { cloneBoard } from "../../utils/boardUtils";
import { chooseAugment, createInitialAugmentState } from "../augments";
import { BONUS_DURATION_MS, BONUS_PIECE, BONUS_PLACEMENT_TARGET, createBonusTimeState } from "../bonusTime";
import { createEmptyItemSlots, ITEM_GAIN_SCORE } from "../items";
import { advanceClock, augmentChoices, playTurn, rewardChoices, startNormal, type TurnState } from "../normalEngine";
import { loadSavedGame, saveCurrentGame } from "../savedGame";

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
    saveCurrentGame({ ...state, gameMode: "normal", deck: DEFAULT_DECK,
      specialPieces: [], specialsGranted: 0, undoSnapshot: null });
    const saved = loadSavedGame()!;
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

  it("preserves the server tray and score in hard mode", () => {
    const state = initial();
    const hard = { tray: initial(56).tray, score: 800 };
    const turn = playTurn(state, { slot: 0, row: 0, col: 0 }, hard)!;
    expect(turn.state).toMatchObject(hard);
    expect(turn.state.bonusTime.placements).toBe(0);
  });
});
