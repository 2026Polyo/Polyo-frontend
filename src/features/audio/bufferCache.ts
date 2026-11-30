import { reportAudioError } from "./reportAudioError";

/** Decoded audio is read-only, so one decode per URL is shared by every player on a context. */
const buffersByContext = new WeakMap<
  AudioContext,
  Map<string, Promise<AudioBuffer>>
>();

/** Fetches and decodes `url` once per context. A failed load is evicted so a later call retries. */
export function loadAudioBuffer(
  context: AudioContext,
  url: string,
): Promise<AudioBuffer> {
  let cache = buffersByContext.get(context);
  if (!cache) {
    cache = new Map();
    buffersByContext.set(context, cache);
  }
  const cached = cache.get(url);
  if (cached) return cached;
  const decoded: Promise<AudioBuffer> = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error("Audio unavailable");
      return response.arrayBuffer();
    })
    .then((bytes) => context.decodeAudioData(bytes))
    .catch((error: unknown) => {
      if (cache.get(url) === decoded) cache.delete(url);
      reportAudioError(url, error);
      throw error;
    });
  cache.set(url, decoded);
  return decoded;
}
