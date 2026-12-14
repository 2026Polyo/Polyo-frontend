import { useEffect, useRef } from "react";
import type { FeedbackCell } from "../features/themes";
import {
  getAudioBus,
  getCueSources,
  loadAudioBuffer,
  pickCueNote,
  playBuffer,
  resumeAudioContext,
  SHARED_CUES,
  type SharedSoundEvent,
  whenAudioContextReady,
} from "../features/audio";
import { getClearTier, type ClearTier } from "../features/clearFeedback";

export interface ClearSoundDetail {
  /** Lines cleared; picks the good/great/excellent voice. */
  cleared: number;
  /** Cells removed, including special-block clears with no line; themes use it. */
  removedCells?: number;
  cells?: readonly FeedbackCell[];
  /** Combo-sound step from `useComboStep`; omit to play no combo sound. */
  comboStep?: number;
}

/** What each game sound event carries. `undefined` means no detail is needed. */
export interface GameSoundDetails {
  pop: undefined;
  popup: undefined;
  gameOver: undefined;
  /** The placed block's color lets themes pick a material sound. */
  placement: { color?: string } | undefined;
  clear: ClearSoundDetail;
}
export type GameSoundEvent = keyof GameSoundDetails;
type DetailArgs<E extends GameSoundEvent> =
  undefined extends GameSoundDetails[E]
    ? [detail?: GameSoundDetails[E]]
    : [detail: GameSoundDetails[E]];
/** One event with its detail, for implementing `play`. */
export type GameSound = {
  [E in GameSoundEvent]: { event: E; detail: GameSoundDetails[E] };
}[GameSoundEvent];

export interface GameAudio {
  /** Resume the AudioContext; call from a user gesture so playback is allowed. */
  resume: () => void;
  play: <E extends GameSoundEvent>(event: E, ...detail: DetailArgs<E>) => void;
}

/** Builds a typed `play` from a handler that receives one event with its detail. */
export function createPlay(handle: (sound: GameSound) => void): GameAudio["play"] {
  return (event, ...detail) =>
    handle({ event, detail: detail[0] } as GameSound);
}

const CLEAR_VOICE: Readonly<Record<ClearTier, SharedSoundEvent>> = {
  good: "clearGood",
  great: "clearGreat",
  excellent: "clearExcellent",
};

type Slots = (AudioBuffer | null)[];

/** Plays the sounds declared in `SHARED_CUES`. */
export function useGameAudio(enabled = true): GameAudio {
  const ctxRef = useRef<AudioContext | null>(null);
  // One entry per cue once it has settled; a slot is null when that file failed.
  const slotsRef = useRef(new Map<SharedSoundEvent, Slots>());

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    const slots = slotsRef.current;
    const cancel = whenAudioContextReady((ctx) => {
      ctxRef.current = ctx;
      // Cached per context, so remounting a screen reuses the decoded buffers.
      // Failures are reported by the cache and leave only that slot empty.
      for (const [event, cue] of Object.entries(SHARED_CUES) as [
        SharedSoundEvent,
        (typeof SHARED_CUES)[SharedSoundEvent],
      ][]) {
        void Promise.allSettled(
          getCueSources(cue).map((url) => loadAudioBuffer(ctx, url)),
        ).then((results) => {
          if (disposed) return;
          slots.set(
            event,
            results.map((result) =>
              result.status === "fulfilled" ? result.value : null,
            ),
          );
        });
      }
    });

    // The shared context stays open; only this hook's references are dropped.
    return () => {
      cancel();
      disposed = true;
      ctxRef.current = null;
      slots.clear();
    };
  }, [enabled]);

  function playCue(event: SharedSoundEvent, step?: number) {
    const ctx = ctxRef.current;
    if (!enabled || !ctx || ctx.state === "closed") return;
    const cue = SHARED_CUES[event];
    const note = pickCueNote(cue, slotsRef.current.get(event) ?? [], { step });
    if (!note) return;
    playBuffer(ctx, note.buffer, {
      output: getAudioBus(cue.bus ?? "sfx") ?? undefined,
      gain: cue.volume,
      rate: note.rate,
    });
  }

  function resume() {
    // Browsers start the context suspended until a user gesture occurs.
    if (ctxRef.current) resumeAudioContext();
  }

  function handle(sound: GameSound) {
    switch (sound.event) {
      case "pop":
      case "popup":
      case "gameOver":
      case "placement":
        playCue(sound.event);
        return;
      case "clear": {
        const { cleared, comboStep } = sound.detail;
        const tier = getClearTier(cleared);
        if (tier) playCue(CLEAR_VOICE[tier]);
        if (cleared > 0 && comboStep !== undefined) playCue("combo", comboStep);
        return;
      }
    }
  }

  return { resume, play: createPlay(handle) };
}
