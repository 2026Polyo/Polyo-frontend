import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizeUnlocks, specialFromId, syncBlockUnlocks } from "../blockUnlockSync";
import { loadStash, loadUnlockedBlocks, saveStash, saveUnlockedBlocks } from "../specialStash";
import { LOCKABLE_BLOCK_IDS, PIECES } from "../../mocks/gameData";

afterEach(() => vi.unstubAllGlobals());

describe("account block unlocks", () => {
  it("keeps local unlocks separate from other accounts and legacy storage", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) });
    const piece = specialFromId(`ghost-${PIECES[0].id}`)!;
    saveStash([piece]);
    saveUnlockedBlocks([LOCKABLE_BLOCK_IDS[0]]);
    expect(loadStash("1")).toEqual([]);
    expect(loadUnlockedBlocks("1")).toEqual([]);
    saveStash([piece], "1");
    saveUnlockedBlocks([LOCKABLE_BLOCK_IDS[0]], "1");
    expect(loadStash("1")).toEqual([piece]);
    expect(loadUnlockedBlocks("1")).toEqual([LOCKABLE_BLOCK_IDS[0]]);
    expect(loadStash("2")).toEqual([]);
    expect(loadUnlockedBlocks("2")).toEqual([]);
  });

  it("rebuilds special blocks and discards unknown or duplicate ids", () => {
    const id = `ghost-${PIECES[0].id}`;
    expect(specialFromId(id)).toMatchObject({ id, special: "ghost", baseId: PIECES[0].id, cells: PIECES[0].cells });
    expect(specialFromId("ghost-invalid")).toBeUndefined();
    expect(normalizeUnlocks({ base: [LOCKABLE_BLOCK_IDS[0], "unknown"], special: [id, id, "invalid"] }))
      .toEqual({ base: [LOCKABLE_BLOCK_IDS[0]], special: [id] });
  });

  it("sends local unlocks for a union and accepts server unlocks", async () => {
    const id = `line-${PIECES[0].id}`;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200,
      json: async () => ({ success: true, data: { base: [LOCKABLE_BLOCK_IDS[0]], special: [id] } }) }));
    const result = await syncBlockUnlocks({ base: [], special: [] }, "token");
    expect(result).toEqual({ base: [LOCKABLE_BLOCK_IDS[0]], special: [id] });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/api/v1/block-unlocks"), expect.objectContaining({ method: "POST", body: '{"base":[],"special":[]}' }));
  });
});
