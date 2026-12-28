import { useEffect, useRef } from "react";
import { getGameTheme, type GameThemeId } from "../features/themes";
import {
  createThemeAudioPlayer,
  type ThemeAudioPlayer,
} from "../features/themes";
import { preloadMinecraftOriginalAudio } from "../features/themes";
import { preloadThemeFiles } from "../features/themes";
import { getAudioBus, whenAudioContextReady } from "../features/audio";
import { createPlay, useGameAudio, type GameAudio } from "./useGameAudio";

/** UI, game-over, clear voice and combo cues are shared; only field cues are replaced. */
export function routeThemeAudio(
  shared: GameAudio,
  getPlayer: () => ThemeAudioPlayer | null,
  customFields: boolean,
): GameAudio {
  return {
    resume: shared.resume,
    play: createPlay((sound) => {
      if (sound.event === "placement") {
        const player = customFields ? getPlayer() : null;
        if (player) player.play("placement", 1, { color: sound.detail?.color });
        else shared.play("placement", sound.detail);
        return;
      }
      if (sound.event === "clear") {
        shared.play("clear", sound.detail);
        const { cleared, removedCells = cleared, cells } = sound.detail;
        if (customFields && removedCells > 0)
          getPlayer()?.play("clear", Math.max(1, cleared), { cells });
        return;
      }
      shared.play(sound.event);
    }),
  };
}

export function useThemeAudio(themeId: GameThemeId, active = true): GameAudio {
  const theme = getGameTheme(themeId);
  // Shared and themed cues use the app-wide context, so the start-screen gesture unlocks both.
  const shared = useGameAudio();
  const player = useRef<ThemeAudioPlayer | null>(null);
  useEffect(() => {
    if (active) return;
    // Warm every themed cue (not just placement) so the first clear is not dropped while loading.
    return whenAudioContextReady((ctx) => {
      for (const cue of Object.values(theme.sounds)) {
        if (cue?.kind === "minecraft")
          void preloadMinecraftOriginalAudio(ctx).catch(() => undefined);
        if (cue?.kind === "file" || cue?.kind === "files")
          void preloadThemeFiles(ctx, cue);
      }
    });
  }, [active, theme]);
  useEffect(() => {
    if (!active || theme.soundMode !== "custom") return;
    let audio: ThemeAudioPlayer | null = null;
    const cancel = whenAudioContextReady((ctx) => {
      try {
        audio = createThemeAudioPlayer(
          ctx,
          theme.sounds,
          undefined,
          undefined,
          getAudioBus("sfx") ?? undefined,
        );
        player.current = audio;
      } catch {
        // Unsupported/unavailable audio must never prevent placing blocks.
      }
    });
    return () => {
      cancel();
      audio?.dispose();
      if (audio && player.current === audio) player.current = null;
    };
  }, [active, theme]);

  return routeThemeAudio(
    shared,
    () => player.current,
    theme.soundMode === "custom",
  );
}
