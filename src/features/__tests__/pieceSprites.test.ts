import { describe, expect, it } from "vitest";
import { colorClass, SPECIAL_COLORS } from "../../mocks/gameData";
import { catSpritePosition, pieceSprite } from "../themes/pieceSprites";

describe("piece preview WebP frames", () => {
  it("maps each tile colour to a distinct frame and falls back to cyan", () => {
    const frame = (color: string) => pieceSprite("classic.webp", color);
    const frames = Object.keys(colorClass).map(frame);
    expect(new Set(frames.map((style) => JSON.stringify(style))).size).toBe(18);
    expect(frame("cyan")).toMatchObject({ "--piece-position": "0% 0%" });
    expect(frame("ghost")).toMatchObject({ "--piece-position": "100% 50%" });
    expect(frame("boost")).toMatchObject({ "--piece-position": "100% 100%" });
    expect(frame("unknown")).toEqual(frame("cyan"));
  });

  it("indexes joined cat edges and continues each coat across a 2×2 pattern", () => {
    const frames = new Set<string>();
    const sides = ["top", "right", "bottom", "left"];
    for (const color of ["cyan", ...SPECIAL_COLORS]) {
      for (let mask = 0; mask < 16; mask++) {
        const joined = sides.filter((_, bit) => mask & (1 << bit)).join(" ");
        for (const row of [0, 1]) {
          for (const col of [0, 1]) {
            const frame = catSpritePosition(color, joined, row, col);
            expect(catSpritePosition(color, joined, row + 2, col + 2)).toBe(frame);
            frames.add(frame);
          }
        }
      }
    }
    expect(frames.size).toBe(512);
    expect(catSpritePosition("lime", "top right", 0, 0)).toBe("20% 0%");
    expect(catSpritePosition("boost", sides.join(" "), 1, 1)).toBe("100% 100%");
  });
});
