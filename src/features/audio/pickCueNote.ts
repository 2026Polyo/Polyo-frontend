import type { SoundCue } from "./types";

export interface CueNote {
  buffer: AudioBuffer;
  rate: number;
}

/**
 * Chooses what to play for a cue from its loaded slots (null = that file failed).
 * Returns null when nothing playable is loaded.
 */
export function pickCueNote(
  cue: SoundCue,
  slots: readonly (AudioBuffer | null)[],
  options: { step?: number; random?: () => number } = {},
): CueNote | null {
  const random = options.random ?? Math.random;
  const pick = <T>(items: readonly T[]) =>
    items[Math.min(items.length - 1, Math.floor(random() * items.length))];
  if (cue.kind === "sequence") {
    if (!slots.length) return null;
    const step = Math.max(0, options.step ?? 0);
    const buffer = slots[Math.min(step, slots.length - 1)];
    return buffer ? { buffer, rate: 1 } : null;
  }
  if (cue.kind === "file") {
    const buffer = slots[0];
    if (!buffer) return null;
    const rates = cue.playbackRates;
    return { buffer, rate: rates?.length ? pick(rates) : 1 };
  }
  const loaded = slots.filter((buffer) => buffer !== null);
  if (!loaded.length) return null;
  return { buffer: pick(loaded), rate: cue.rate ?? 1 };
}
