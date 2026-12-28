/**
 * App-wide AudioContext. Screens share this one context instead of creating and
 * closing their own, so a single user-gesture unlock covers every screen and
 * decoded buffers survive screen changes.
 */
let context: AudioContext | null = null;

import type { AudioBusName } from "./types";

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

type ContextListener = (ctx: AudioContext) => void;
const waitingForContext = new Set<ContextListener>();
const FIRST_INPUT_EVENTS = ["pointerdown", "keydown", "touchstart"] as const;
let listeningForFirstInput = false;

function handleFirstInput() {
  for (const type of FIRST_INPUT_EVENTS)
    window.removeEventListener(type, handleFirstInput, true);
  listeningForFirstInput = false;
  const ctx = getAudioContext();
  const listeners = [...waitingForContext];
  waitingForContext.clear();
  if (ctx) for (const listener of listeners) listener(ctx);
}

/**
 * Runs `listener` with the shared context, creating it on the first user input.
 * Constructing an AudioContext can block the main thread for hundreds of ms, and
 * nothing can play before a gesture anyway, so it is kept off the first paint.
 * Returns a function that cancels a listener that has not run yet.
 */
export function whenAudioContextReady(listener: ContextListener): () => void {
  if (context && context.state !== "closed") {
    listener(context);
    return () => undefined;
  }
  if (typeof window === "undefined" || typeof AudioContext === "undefined")
    return () => undefined;
  waitingForContext.add(listener);
  if (!listeningForFirstInput) {
    listeningForFirstInput = true;
    for (const type of FIRST_INPUT_EVENTS)
      window.addEventListener(type, handleFirstInput, {
        capture: true,
        passive: true,
      });
  }
  return () => {
    waitingForContext.delete(listener);
  };
}

/** Browsers start the context suspended; call this from a user gesture. */
export function resumeAudioContext(): void {
  if (context?.state === "suspended") context.resume().catch(() => undefined);
}
