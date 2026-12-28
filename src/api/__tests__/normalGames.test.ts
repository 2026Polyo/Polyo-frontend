import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_TOKEN_KEY } from "../auth";
import { startNormalGame } from "../normalGames";
import { ApiRequestError } from "../scores";

function stubToken() {
  const store: Record<string, string> = { [AUTH_TOKEN_KEY]: "token" };
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
  });
}

function respond(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("startNormalGame", () => {
  it("sends the deck and loadout and returns the server setup", async () => {
    stubToken();
    const data = { gameId: "g1", seed: 42, deck: ["square-2x2"], specials: ["ghost-square-2x2"], unlocked: [] };
    const fetch = respond(200, { success: true, data, error: null });
    vi.stubGlobal("fetch", fetch);

    await expect(startNormalGame(["square-2x2"], ["ghost-square-2x2"])).resolves.toEqual(data);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/api/v1/normal-games");
    expect(JSON.parse(init.body as string)).toEqual({ deck: ["square-2x2"], specials: ["ghost-square-2x2"] });
  });

  it.each([0, 0xffffffff])("accepts the server seed %d unchanged", async (seed) => {
    stubToken();
    const data = { gameId: "g1", seed, deck: ["square-2x2"], specials: [], unlocked: [] };
    vi.stubGlobal("fetch", respond(200, { success: true, data }));
    await expect(startNormalGame(data.deck, [])).resolves.toEqual(data);
  });

  it.each([
    { seed: undefined }, { seed: -1 }, { seed: 0x100000000 }, { seed: 1.5 },
    { gameId: "" }, { deck: ["line-4-vertical", "square-2x2"] }, { specials: [] }, { unlocked: null },
  ])("rejects an inconsistent start response %j", async (override) => {
    stubToken();
    const deck = ["square-2x2", "line-4-vertical"];
    const specials = ["ghost-square-2x2"];
    const data = { gameId: "g1", seed: 42, deck, specials, unlocked: [], ...override };
    vi.stubGlobal("fetch", respond(200, { success: true, data }));
    await expect(startNormalGame(deck, specials)).rejects.toMatchObject({ code: "INVALID_GAME_SETUP" });
  });

  it("keeps the server's reason for a rejected deck and does not offer a retry", async () => {
    stubToken();
    vi.stubGlobal("fetch", respond(403, {
      success: false, data: null,
      error: { code: "NORMAL_GAME_BLOCK_LOCKED", message: "해금되지 않은 블록이 덱에 있습니다." },
    }));
    const error = await startNormalGame([], []).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      code: "NORMAL_GAME_BLOCK_LOCKED", status: 403, retryable: false,
      message: "해금되지 않은 블록이 덱에 있습니다.",
    });
  });

  it("marks connection and server failures as retryable", async () => {
    stubToken();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    await expect(startNormalGame([], [])).rejects.toMatchObject({ retryable: true, status: 0 });

    vi.stubGlobal("fetch", respond(500, { success: false, data: null, error: null }));
    await expect(startNormalGame([], [])).rejects.toMatchObject({
      retryable: true, message: "일반모드를 시작하지 못했습니다.",
    });
  });
});
