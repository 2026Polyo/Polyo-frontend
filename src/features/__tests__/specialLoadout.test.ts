import { describe, expect, it } from "vitest";
import { normalizeSpecialLoadout, MAX_LOADOUT } from "../specialStash";
import type { PieceTemplate } from "../../types";

const stash = [{ id: "ghost-a" }, { id: "line-b" }, { id: "bomb-c" }] as PieceTemplate[];

describe("special loadout normalization", () => {
  it("frees slots occupied by missing or duplicate blocks", () => {
    expect(normalizeSpecialLoadout(["ghost-a", "missing"], stash)).toEqual(["ghost-a"]);
    expect(normalizeSpecialLoadout(["ghost-a", "ghost-a"], stash)).toEqual(["ghost-a"]);
    expect(normalizeSpecialLoadout(["ghost-a", "line-b"], stash)).toEqual(["ghost-a", "line-b"]);
  });

  it("keeps the existing limit and selection order", () => {
    const result = normalizeSpecialLoadout(["missing", "line-b", "ghost-a", "bomb-c"], stash);
    expect(result).toEqual(["line-b", "ghost-a"]);
    expect(result).toHaveLength(MAX_LOADOUT);
  });
});
