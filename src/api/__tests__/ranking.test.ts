import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRanking } from "../ranking";

afterEach(() => vi.unstubAllGlobals());

describe("ranking pagination", () => {
  it("supports older servers that return the full list", async () => {
    const rankings = Array.from({ length: 25 }, (_, index) => ({
      rank: index + 1, userId: String(index + 1), nickname: `user${index + 1}`, score: 100 - index,
    }));
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200,
      json: async () => ({ success: true, data: { type: "normal", rankings } }) }));

    const result = await fetchRanking("normal", 1, "1");
    expect(result.rankings.map((entry) => entry.rank)).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(result.totalPages).toBe(3);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("page=1&size=10"), expect.anything());
    expect(result.myRanking?.rank).toBe(1);
  });

  it("preserves the server page and separate current-user rank", async () => {
    const myRanking = { rank: 30, userId: "30", nickname: "me", score: 10 };
    vi.stubGlobal("localStorage", { getItem: () => null });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200,
      json: async () => ({ success: true, data: { type: "hard", rankings: [], page: 0,
        size: 10, totalElements: 30, totalPages: 3, myRanking } }) }));

    const result = await fetchRanking("hard", 0, "30");
    expect(result.totalPages).toBe(3);
    expect(result.myRanking).toEqual(myRanking);
  });
});
