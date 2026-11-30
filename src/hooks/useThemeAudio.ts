import { useEffect, useRef } from "react";
import { getGameTheme, type GameThemeId } from "../features/themes";
import {
  createThemeAudioPlayer,
  type ThemeAudioPlayer,
} from "../features/themes";
import { preloadMinecraftOriginalAudio } from "../features/themes";
import { preloadThemeFiles } from "../features/themes";
import { getAudioBus, getAudioContext } from "../features/audio";
import { useGameAudio, type GameAudio } from "./useGameAudio";

/** UI, game-over, clear voice and combo cues are shared; only field cues are replaced. */
export function routeThemeAudio(
  shared: GameAudio,
  getPlayer: () => ThemeAudioPlayer | null,
  customFields: boolean,
): GameAudio {
  return {
    ...shared,
    playPlacement: (color) => {
      const player = customFields ? getPlayer() : null;
      if (player) player.play("placement", 1, { color });
      else shared.playPlacement();
    },
    playClearFeedback: (cleared, removedCells = cleared, cells) => {
      shared.playClearFeedback(cleared);
      if (customFields && removedCells > 0)
        getPlayer()?.play("clear", Math.max(1, cleared), { cells });
    },
  };
}

export function useThemeAudio(themeId: GameThemeId, active = true): GameAudio {
  const theme = getGameTheme(themeId);
  // Shared and themed cues use the app-wide context, so the start-screen gesture unlocks both.
  const shared = useGameAudio();
  const player = useRef<ThemeAudioPlayer | null>(null);
  useEffect(() => {
    if (active) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    const cue = theme.sounds.placement;
    if (cue?.kind === "minecraft")
      void preloadMinecraftOriginalAudio(ctx).catch(() => undefined);
    if (cue?.kind === "file" || cue?.kind === "files")
      void preloadThemeFiles(ctx, cue);
  }, [active, theme]);
  useEffect(() => {
    if (!active || theme.soundMode !== "custom") return;
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const audio = createThemeAudioPlayer(
        ctx,
        theme.sounds,
        undefined,
        undefined,
        getAudioBus("sfx") ?? undefined,
      );
      player.current = audio;
      return () => {
        audio.dispose();
        if (player.current === audio) player.current = null;
      };
    } catch {
      // Unsupported/unavailable audio must never prevent placing blocks.
    }
  }, [active, theme]);

  return routeThemeAudio(
    shared,
    () => player.current,
    theme.soundMode === "custom",
  );
}
