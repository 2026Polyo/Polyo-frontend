import { describe, expect, it, vi } from "vitest";
import { routeThemeAudio } from "../useThemeAudio";
import type { GameAudio } from "../useGameAudio";
import { getGameTheme } from "../../features/themes";
import { createComboStepCounter } from "../../features/clearFeedback";

function sharedAudio() {
  const play = vi.fn();
  return { resume: vi.fn(), play: play as unknown as GameAudio["play"], calls: play };
}
const themePlayer = () => ({ play: vi.fn(), resume: vi.fn(), dispose: vi.fn() });

describe("common effects with themed field audio", () => {
  it.each(["theme_classic", "theme_neon", "theme_jelly", "theme_minecraft", "theme_cat"])(
    "%s keeps buttons, popups and game-over shared", id => {
      const shared = sharedAudio();
      const theme = themePlayer();
      const audio = routeThemeAudio(shared, () => theme, getGameTheme(id).soundMode === "custom");
      audio.resume(); audio.play("pop"); audio.play("popup"); audio.play("gameOver");
      expect(shared.resume).toHaveBeenCalledOnce();
      expect(shared.calls.mock.calls).toEqual([["pop"], ["popup"], ["gameOver"]]);
      expect(theme.play).not.toHaveBeenCalled();
    },
  );
  it("replaces only neon placement, while clear voice/combo and neon removal both play once", () => {
    const shared = sharedAudio(), theme = themePlayer();
    const audio = routeThemeAudio(shared, () => theme, true);
    audio.play("placement", { color: "cyan" });
    expect(shared.calls).not.toHaveBeenCalled();
    expect(theme.play).toHaveBeenNthCalledWith(1, "placement", 1, { color: "cyan" });
    const clear = { cleared: 2, removedCells: 15, comboStep: 0 };
    audio.play("clear", clear);
    expect(shared.calls).toHaveBeenCalledExactlyOnceWith("clear", clear);
    expect(theme.play).toHaveBeenNthCalledWith(2, "clear", 2, { cells: undefined });
    audio.play("clear", { cleared: 0, removedCells: 0 });
    expect(theme.play).toHaveBeenCalledTimes(2);
    audio.play("clear", { cleared: 0, removedCells: 3 });
    expect(theme.play).toHaveBeenLastCalledWith("clear", 1, { cells: undefined });
  });
  it.each(["theme_classic"])(
    "%s keeps the existing field sound", id => {
      const shared = sharedAudio(), theme = themePlayer();
      const audio = routeThemeAudio(shared, () => theme, getGameTheme(id).soundMode === "custom");
      audio.play("placement"); audio.play("clear", { cleared: 1, removedCells: 8 });
      expect(shared.calls.mock.calls).toEqual([
        ["placement", undefined],
        ["clear", { cleared: 1, removedCells: 8 }],
      ]);
      expect(theme.play).not.toHaveBeenCalled();
    },
  );
  it.each(["theme_jelly", "theme_minecraft", "theme_cat"])(
    "%s receives placed material and actual cleared colors while common cues still play", id => {
      const shared = sharedAudio(), player = themePlayer();
      const audio = routeThemeAudio(shared, () => player, getGameTheme(id).soundMode === "custom");
      const cells = [{ row: 1, col: 2, color: "lime" }];
      audio.play("placement", { color: "lime" });
      audio.play("clear", { cleared: 1, removedCells: 1, cells });
      expect(player.play).toHaveBeenNthCalledWith(1, "placement", 1, { color: "lime" });
      expect(player.play).toHaveBeenNthCalledWith(2, "clear", 1, { cells });
      expect(shared.calls).toHaveBeenCalledExactlyOnceWith("clear", { cleared: 1, removedCells: 1, cells });
    },
  );
  it("keeps existing audio available when themed audio cannot initialize", () => {
    const shared = sharedAudio();
    const audio = routeThemeAudio(shared, () => null, true);
    audio.play("placement", { color: "cyan" }); audio.play("clear", { cleared: 1, removedCells: 8 });
    audio.play("gameOver");
    expect(shared.calls.mock.calls.map(([event]) => event)).toEqual(["placement", "clear", "gameOver"]);
  });
});

describe("combo sound step", () => {
  it("advances only on clearing moves and restarts after a reset", () => {
    const combo = createComboStepCounter();
    expect(combo.advance(0)).toBeUndefined();
    expect([combo.advance(1), combo.advance(3), combo.advance(0), combo.advance(2)]).toEqual([0, 1, undefined, 2]);
    combo.reset();
    expect(combo.advance(1)).toBe(0);
  });

  it("keeps separate counters independent", () => {
    const a = createComboStepCounter(), b = createComboStepCounter();
    a.advance(1); a.advance(1);
    expect(b.advance(1)).toBe(0);
  });
});
