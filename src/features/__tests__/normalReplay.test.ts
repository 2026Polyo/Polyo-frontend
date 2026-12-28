import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DECK } from "../../mocks/gameData";
import { canPlace } from "../../utils/placement";
import { BONUS_DURATION_MS, BONUS_PLACEMENT_TARGET } from "../bonusTime";
import { augmentChoices } from "../normalEngine";
import {
  applyNormalAction, createNormalGame, findReplayMismatch, isChoiceDue, isNormalGameOver,
  isNormalReplayLog, isSpecialChoiceDue, REPLAY_VERSION, replayNormalGame,
  type NormalAction, type NormalReplayLog, type NormalReplayState, type NormalSetup,
} from "../normalReplay";
import { loadSavedGame, saveCurrentGame } from "../savedGame";

const setup = (seed = 7): NormalSetup => ({ seed, deck: DEFAULT_DECK, specials: [], unlocked: [] });

/** 규칙 안에서 둘 수 있는 첫 동작을 고른다. 끝났으면 null. */
function nextAction(state: NormalReplayState): NormalAction | null {
  if (isChoiceDue(state)) {
    return isSpecialChoiceDue(state)
      ? { type: "special", index: 0, bonusMs: 0 }
      : { type: "augment", id: augmentChoices(state.augmentState, state.rngState)[0].id, bonusMs: 0 };
  }
  const bonusMs = state.bonusTime.remainingMs > 0 ? Math.max(1, state.bonusTime.remainingMs - 400) : 0;
  for (let slot = 0; slot < 3; slot++) {
    const piece = state.tray[slot];
    if (!piece) continue;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        if (canPlace(state.board, piece, row, col)) return { type: "place", slot, row, col, bonusMs };
      }
    }
  }
  const undo = state.itemSlots.indexOf("undo");
  return undo >= 0 && state.undoSnapshot ? { type: "undo", item: undo, bonusMs } : null;
}

function playOut(seed: number, limit = 400): NormalReplayLog {
  const log: NormalReplayLog = { version: REPLAY_VERSION, setup: setup(seed), actions: [] };
  let state = createNormalGame(log.setup);
  for (let i = 0; i < limit; i++) {
    const action = nextAction(state);
    if (!action) break;
    const next = applyNormalAction(state, action);
    if (!next) break;
    log.actions.push(action);
    state = next;
  }
  return log;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("normal replay", () => {
  it("replays a long game to the same state without ambient randomness", () => {
    const log = playOut(11);
    expect(log.actions.length).toBeGreaterThan(20);
    vi.spyOn(Math, "random").mockImplementation(() => { throw Error("ambient random"); });
    const first = replayNormalGame(JSON.parse(JSON.stringify(log)));
    const second = replayNormalGame(log);
    expect(first.ok && second.ok).toBe(true);
    expect(findReplayMismatch(first.state, {
      ...second.state, deck: second.state.deckIds,
    })).toEqual([]);
    expect(first.state.score).toBeGreaterThan(0);
  });

  it("covers choices on the way: augments are chosen during a played-out game", () => {
    const log = playOut(23);
    expect(log.actions.some((action) => action.type === "augment")).toBe(true);
    const result = replayNormalGame(log);
    expect(result.ok).toBe(true);
    if (result.ok && !nextAction(result.state)) expect(isNormalGameOver(result.state)).toBe(true);
  });

  it("rejects a placement that does not fit or uses an empty slot", () => {
    const state = createNormalGame(setup());
    expect(applyNormalAction(state, { type: "place", slot: 0, row: 8, col: 0, bonusMs: 0 })).toBeNull();
    const placed = applyNormalAction(state, { type: "place", slot: 0, row: 0, col: 0, bonusMs: 0 })!;
    expect(applyNormalAction(placed, { type: "place", slot: 0, row: 4, col: 4, bonusMs: 0 })).toBeNull();
  });

  it("stops a tampered log at the first action that breaks the rules", () => {
    const log = playOut(31, 30);
    const tampered = structuredClone(log);
    tampered.actions[5] = { type: "place", slot: 0, row: 7, col: 7, bonusMs: 0 };
    tampered.actions.splice(6, 0, { type: "undo", item: 2, bonusMs: 0 });
    const result = replayNormalGame(tampered);
    expect(result.ok).toBe(false);
  });

  it("refuses an augment that was not offered and choices that are not due", () => {
    const state = createNormalGame(setup());
    expect(applyNormalAction(state, { type: "augment", id: "clear-score", bonusMs: 0 })).toBeNull();
    expect(applyNormalAction(state, { type: "special", index: 0, bonusMs: 0 })).toBeNull();
    const due = { ...state, score: state.augmentState.nextChoiceScore };
    const offered = augmentChoices(due.augmentState, due.rngState).map((choice) => choice.id);
    expect(applyNormalAction(due, { type: "place", slot: 0, row: 0, col: 0, bonusMs: 0 })).toBeNull();
    expect(applyNormalAction(due, { type: "augment", id: offered[0], bonusMs: 0 })).not.toBeNull();
  });

  it("runs the bonus clock from recorded values and never lets it grow", () => {
    let state = createNormalGame(setup(5));
    state = { ...state, bonusTime: { ...state.bonusTime, placements: BONUS_PLACEMENT_TARGET - 1 } };
    state = applyNormalAction(state, { type: "place", slot: 0, row: 0, col: 0, bonusMs: 0 })!;
    expect(state.bonusTime.remainingMs).toBe(BONUS_DURATION_MS);
    expect(state.tray.every((piece) => piece?.id === "monomino-single")).toBe(true);

    const bonusPlace = { type: "place", slot: 0, row: 7, col: 7 } as const;
    expect(applyNormalAction(state, { ...bonusPlace, bonusMs: BONUS_DURATION_MS + 1 })).toBeNull();
    state = applyNormalAction(state, { ...bonusPlace, bonusMs: 9000.25 })!;
    expect(state.bonusTime.remainingMs).toBe(9000.25);

    // 시간이 다 된 채로 다음 동작을 하면 원래 트레이(보너스 직전에 받은 트레이)가 먼저 돌아온다.
    const restored = state.bonusTime.regularTray!;
    const slot = restored.findIndex(Boolean);
    let expired: NormalReplayState | null = null;
    for (let cell = 0; cell < 64 && !expired; cell++) {
      expired = applyNormalAction(state, { type: "place", slot, row: cell >> 3, col: cell & 7, bonusMs: 0 });
    }
    expect(expired).not.toBeNull();
    expect(expired!.bonusTime.remainingMs).toBe(0);
    expect(expired!.bonusTime.regularTray).toBeNull();
    // 돌아온 원래 트레이의 블록을 두었으므로 그 칸은 비거나 새 트레이로 바뀐다.
    expect(expired!.tray[slot]).not.toEqual(restored[slot]);
  });

  it("undo restores the board and score before the last placement", () => {
    let state = createNormalGame(setup(3));
    state = applyNormalAction(state, { type: "place", slot: 0, row: 0, col: 0, bonusMs: 0 })!;
    const before = state;
    state = applyNormalAction(state, { type: "place", slot: 1, row: 4, col: 4, bonusMs: 0 })
      ?? applyNormalAction(state, { type: "place", slot: 2, row: 4, col: 4, bonusMs: 0 })!;
    state = { ...state, itemSlots: ["undo", null, null] };
    const undone = applyNormalAction(state, { type: "undo", item: 0, bonusMs: 0 })!;
    expect(undone.board).toEqual(before.board);
    expect(undone.score).toBe(before.score);
    expect(undone.itemSlots).toEqual([null, null, null]);
    expect(applyNormalAction(undone, { type: "undo", item: 0, bonusMs: 0 })).toBeNull();
  });

  it("reroll and gravity consume their item slot", () => {
    let state = createNormalGame(setup(9));
    state = { ...state, itemSlots: ["reroll", "gravity", null] };
    const rerolled = applyNormalAction(state, { type: "reroll", item: 0, slots: [], picks: [], bonusMs: 0 })!;
    expect(rerolled.itemSlots[0]).toBeNull();
    expect(rerolled.rngState).not.toBe(state.rngState);
    expect(applyNormalAction(state, { type: "reroll", item: 1, slots: [], picks: [], bonusMs: 0 })).toBeNull();

    // 아래가 빈 블록이 있어야 중력이 의미가 있다.
    const board = state.board.map((row) => [...row]);
    board[0][0] = "cyan";
    const fallen = applyNormalAction({ ...state, board }, { type: "gravity", item: 1, bonusMs: 0 })!;
    expect(fallen.board[0][0]).toBeNull();
    expect(fallen.board[7][0]).toBe("cyan");
    expect(fallen.itemSlots[1]).toBeNull();
    expect(applyNormalAction(state, { type: "gravity", item: 1, bonusMs: 0 })).toBeNull();
  });

  it("keeps the log through the saved game so a continued game stays verifiable", () => {
    let raw = "";
    vi.stubGlobal("localStorage", {
      setItem: (_key: string, value: string) => { raw = value; },
      getItem: () => raw,
    });
    const log = playOut(41, 12);
    const { state } = replayNormalGame(log);
    saveCurrentGame("alice", {
      ...state, gameMode: "normal", deck: state.deckIds, undoSnapshot: state.undoSnapshot, replay: log,
    });
    const saved = loadSavedGame("alice")!;
    expect(isNormalReplayLog(saved.replay)).toBe(true);
    expect(saved.replay).toEqual(log);
    expect(isNormalReplayLog({ ...log, version: 0 })).toBe(false);
  });
});
