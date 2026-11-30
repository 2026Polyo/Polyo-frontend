/**
 * App-wide AudioContext. Screens share this one context instead of creating and
 * closing their own, so a single user-gesture unlock covers every screen and
 * decoded buffers survive screen changes.
 */
let context: AudioContext | null = null;

/** Returns the shared context, creating it on first use. Null when Web Audio is unavailable. */
export function getAudioContext(): AudioContext | null {
  if (context && context.state !== "closed") return context;
  if (typeof AudioContext === "undefined") return null;
  try {
    context = new AudioContext();
  } catch {
    context = null;
  }
  return context;
}

/** Browsers start the context suspended; call this from a user gesture. */
export function resumeAudioContext(): void {
  if (context?.state === "suspended") context.resume().catch(() => undefined);
}
