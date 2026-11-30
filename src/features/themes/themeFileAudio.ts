import { loadAudioBuffer } from "../audio/bufferCache";
import type { FileCue } from "../audio/types";

/** Share decoded assets, while playback and variation order stay player-local. */
export async function preloadThemeFiles(
  context: AudioContext,
  cue: FileCue,
): Promise<{ src: string; buffer: AudioBuffer }[]> {
  const sources = cue.kind === "file" ? [cue.src] : [...new Set(cue.sources)];
  const results = await Promise.allSettled(
    sources.map(async (src) => ({
      src,
      buffer: await loadAudioBuffer(context, src),
    })),
  );
  return results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
}
