/**
 * App-wide AudioContext. Screens share this one context instead of creating and
 * closing their own, so a single user-gesture unlock covers every screen and
 * decoded buffers survive screen changes.
 */
let context: AudioContext | null = null;

/** sfx: placement, clear, combo, UI. voice: spoken clear praise. Both feed master. */
export type AudioBusName = "sfx" | "voice";
type AudioBuses = Record<AudioBusName | "master", GainNode>;
let buses: AudioBuses | null = null;

function createBuses(ctx: AudioContext): AudioBuses | null {
  try {
    // GainNodes start at 1.0, so routing through the buses does not change loudness.
    const master = ctx.createGain();
    const sfx = ctx.createGain();
    const voice = ctx.createGain();
    master.connect(ctx.destination);
    sfx.connect(master);
    voice.connect(master);
    return { master, sfx, voice };
  } catch {
    return null;
  }
}

/** Returns the shared context, creating it on first use. Null when Web Audio is unavailable. */
export function getAudioContext(): AudioContext | null {
  if (context && context.state !== "closed") return context;
  context = buses = null;
  if (typeof AudioContext === "undefined") return null;
  try {
    context = new AudioContext();
    buses = createBuses(context);
  } catch {
    context = null;
  }
  return context;
}

/** Output node for a bus on the shared context; falls back to the destination if buses failed. */
export function getAudioBus(name: AudioBusName): AudioNode | null {
  const ctx = getAudioContext();
  if (!ctx) return null;
  return buses?.[name] ?? ctx.destination;
}

/** Browsers start the context suspended; call this from a user gesture. */
export function resumeAudioContext(): void {
  if (context?.state === "suspended") context.resume().catch(() => undefined);
}
