import { describe, expect, it } from "vitest";
import { colorClass } from "../../mocks/gameData";
import { pieceSprite } from "../themes/pieceSprites";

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

});
