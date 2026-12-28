import { afterEach, describe, expect, it, vi } from "vitest";
import { JELLY_THEME, getThemeTileStyle } from "../themes/gameThemes";
import { jellyTexture, preloadJellyTextures } from "../themes/jellyTextures";

afterEach(() => vi.unstubAllGlobals());

describe("jelly textures", () => {
  it("has a dedicated WebP for every regular and special tile", () => {
    const colors = Object.keys(JELLY_THEME.palette);
    expect(colors).toHaveLength(18);
    for (const color of colors) {
      const url = jellyTexture(color);
      expect(url).toContain("/" + color + ".webp");
      expect(getThemeTileStyle(JELLY_THEME, color)).toMatchObject({
        "--jelly-texture": `url("${url}")`,
      });
    }
  });

  it("keeps CSS after a decode failure and switches only after a successful retry", async () => {
    const dataset = {};
    vi.stubGlobal("document", { documentElement: { dataset } });
    vi.stubGlobal("Image", class {});
    await preloadJellyTextures();
    expect(dataset).toEqual({});

    const decode = vi.fn().mockResolvedValue(undefined).mockRejectedValueOnce(new Error("WebP"));
    vi.stubGlobal("Image", class {
      decode() { return decode(); }
    });
    await preloadJellyTextures();
    expect(dataset).toEqual({});
    decode.mockClear();
    const ready = preloadJellyTextures();
    expect(preloadJellyTextures()).toBe(ready);
    expect(dataset).toEqual({ jellyTextures: "loading" });
    await ready;
    expect(decode).toHaveBeenCalledTimes(18);
    expect(dataset).toEqual({ jellyTextures: "ready" });
  });
});
