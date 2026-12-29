import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_DECK } from "../../mocks/gameData";
import { AUTH_TOKEN_KEY } from "../auth";
import { loadDeck, saveDeck } from "../deck";

const deck = DEFAULT_DECK.slice(0, 10);
const specials = ["ghost-square-2x2"];
const owned = { base: ["monomino-single"], special: specials };
const baseKey = "block-blast-base-loadout:user:1";
const specialKey = "block-blast-special-loadout:user:1";
const oldDeck = ["monomino-single", ...deck.slice(1)];
const empty = { deck: [], specials: [] };

function setup() {
  const storage = new Map([[AUTH_TOKEN_KEY, "token"]]);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
  });
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  return { storage, fetch };
}

function response(data: unknown) {
  return new Response(JSON.stringify({ success: true, data }));
}

afterEach(() => vi.unstubAllGlobals());

describe("server deck", () => {
  it("prefers the server and never overwrites it with browser data", async () => {
    const { storage, fetch } = setup();
    storage.set(baseKey, JSON.stringify(oldDeck));
    fetch.mockResolvedValueOnce(response({ deck, specials }));
    await expect(loadDeck("1", "token", owned)).resolves.toEqual({ deck, specials });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(storage.has(baseKey)).toBe(false);
  });

  it("imports the current account only and accepts a concurrent server save", async () => {
    const { storage, fetch } = setup();
    storage.set(baseKey, JSON.stringify(oldDeck));
    storage.set(specialKey, JSON.stringify(specials));
    storage.set("block-blast-base-loadout:user:2", "untouched");
    fetch.mockResolvedValueOnce(response(empty)).mockResolvedValueOnce(response({ deck, specials: [] }));
    await expect(loadDeck("1", "token", owned)).resolves.toEqual({ deck, specials: [] });
    expect(fetch.mock.calls[1][0]).toContain("/api/v1/deck?initializeOnly=true");
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ deck: oldDeck, specials });
    expect(storage.has(baseKey)).toBe(false);
    expect(storage.has(specialKey)).toBe(false);
    expect(storage.get("block-blast-base-loadout:user:2")).toBe("untouched");
  });

  it("uses defaults without writing when no deck exists", async () => {
    const { storage, fetch } = setup();
    storage.set("block-blast-base-loadout", JSON.stringify(oldDeck));
    fetch.mockResolvedValueOnce(response(empty));
    await expect(loadDeck("1", "token", owned)).resolves.toEqual({ deck, specials: [] });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("waits for unlock sync if a second device equips a newly unlocked block", async () => {
    const { storage, fetch } = setup();
    storage.set(baseKey, JSON.stringify(deck));
    fetch.mockResolvedValueOnce(response({ deck: oldDeck, specials }));
    await expect(loadDeck("1", "token", { base: [], special: [] })).rejects.toThrow();
    expect(storage.has(baseKey)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("retains the legacy deck if an import fails", async () => {
    const { storage, fetch } = setup();
    storage.set(baseKey, JSON.stringify(oldDeck));
    fetch.mockResolvedValueOnce(response(empty)).mockRejectedValueOnce(new Error("offline"));
    await expect(loadDeck("1", "token", owned)).rejects.toThrow();
    expect(storage.has(baseKey)).toBe(true);
  });

  it("does not import or save with another account's token", async () => {
    const { storage, fetch } = setup();
    storage.set(baseKey, JSON.stringify(oldDeck));
    fetch.mockResolvedValueOnce(response(empty));
    const pending = loadDeck("1", "token", owned);
    storage.set(AUTH_TOKEN_KEY, "other");
    await expect(pending).rejects.toThrow();
    await expect(saveDeck("token", { deck, specials })).rejects.toThrow();
    expect(storage.has(baseKey)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("saves the exact ordered deck and rejects a mismatched response", async () => {
    const { fetch } = setup();
    fetch.mockResolvedValueOnce(response({ deck, specials })).mockResolvedValueOnce(response({ deck, specials: [] }));
    await expect(saveDeck("token", { deck, specials })).resolves.toEqual({ deck, specials });
    expect(fetch.mock.calls[0][1].method).toBe("PUT");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ deck, specials });
    await expect(saveDeck("token", { deck, specials })).rejects.toThrow();
  });
});
