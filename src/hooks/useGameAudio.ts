import { useEffect, useRef } from "react";
import type { FeedbackCell } from "../features/themes";
import {
  getAudioBus,
  getAudioContext,
  loadAudioBuffer,
  playBuffer,
  resumeAudioContext,
  type AudioBusName,
} from "../features/audio";
import trackSound from "../asset/sound/track.mp3";
import popSound from "../asset/sound/pop.mp3";
import popupSound from "../asset/sound/popup.mp3";
import goodM from "../asset/sound/good_m.wav";
import goodFm from "../asset/sound/good_fm.wav";
import greatM from "../asset/sound/great_m.wav";
import greatFm from "../asset/sound/great_fm.wav";
import excellentM from "../asset/sound/exellent_m.wav";
import excellentFm from "../asset/sound/exellent_fm.wav";
import { getClearTier } from "../features/clearFeedback";
import combo1 from "../asset/sound/combo1.mp3";
import combo2 from "../asset/sound/combo2.mp3";
import combo3 from "../asset/sound/combo3.mp3";
import combo4 from "../asset/sound/combo4.mp3";
import combo5 from "../asset/sound/combo5.mp3";
import combo6 from "../asset/sound/combo6.mp3";
import combo7 from "../asset/sound/combo7.mp3";
import combo8 from "../asset/sound/combo8.mp3";
import gameOverSound from "../asset/sound/game_over.mp3";

const COMBO_SOUNDS = [
  combo1,
  combo2,
  combo3,
  combo4,
  combo5,
  combo6,
  combo7,
  combo8,
];

export interface GameAudio {
  /** Resume the AudioContext; call from a user gesture so playback is allowed. */
  resume: () => void;
  playPop: () => void;
  /** The "block placed" track sound. */
  playPlacement: (color?: string) => void;
  /** Legacy uses line count; theme audio also accepts removed cells for special-block clears. */
  playClearFeedback: (
    cleared: number,
    removedCells?: number,
    cells?: readonly FeedbackCell[],
  ) => void;
  /** Reset the combo-sound escalation back to the first step. */
  resetComboSound: () => void;
  playGameOver: () => void;
  playPopup: () => void;
}

export function useGameAudio(enabled = true): GameAudio {
  const ctxRef = useRef<AudioContext | null>(null);
  const trackRef = useRef<AudioBuffer | null>(null);
  const popRef = useRef<AudioBuffer | null>(null);
  const popupRef = useRef<AudioBuffer | null>(null);
  const goodRef = useRef<AudioBuffer[]>([]);
  const greatRef = useRef<AudioBuffer[]>([]);
  const excellentRef = useRef<AudioBuffer[]>([]);
  // Indexed by combo step; a slot is null when that one file failed to load.
  const comboRef = useRef<(AudioBuffer | null)[]>([]);
  const comboStepRef = useRef(0);
  const gameOverRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    let disposed = false;
    ctxRef.current = ctx;
    // Cached per context, so remounting a screen reuses the decoded buffers.
    // Failures are reported by the cache and leave only that slot empty.
    const loadOne = (url: string, assign: (buffer: AudioBuffer) => void) =>
      loadAudioBuffer(ctx, url).then(
        (buffer) => {
          if (!disposed) assign(buffer);
        },
        () => undefined,
      );
    const loadSlots = (
      urls: readonly string[],
      assign: (buffers: (AudioBuffer | null)[]) => void,
    ) =>
      Promise.allSettled(urls.map((url) => loadAudioBuffer(ctx, url))).then(
        (results) => {
          if (disposed) return;
          assign(
            results.map((result) =>
              result.status === "fulfilled" ? result.value : null,
            ),
          );
        },
      );
    const loadPool = (
      urls: readonly string[],
      assign: (buffers: AudioBuffer[]) => void,
    ) =>
      loadSlots(urls, (slots) =>
        assign(slots.filter((buffer) => buffer !== null)),
      );

    loadOne(trackSound, (buffer) => (trackRef.current = buffer));
    loadOne(popSound, (buffer) => (popRef.current = buffer));
    loadOne(popupSound, (buffer) => (popupRef.current = buffer));
    loadPool([goodM, goodFm], (buffers) => (goodRef.current = buffers));
    loadPool([greatM, greatFm], (buffers) => (greatRef.current = buffers));
    loadPool(
      [excellentM, excellentFm],
      (buffers) => (excellentRef.current = buffers),
    );
    loadSlots(COMBO_SOUNDS, (buffers) => (comboRef.current = buffers));
    loadOne(gameOverSound, (buffer) => (gameOverRef.current = buffer));

    // The shared context stays open; only this hook's references are dropped.
    return () => {
      disposed = true;
      ctxRef.current = null;
      trackRef.current =
        popRef.current =
        popupRef.current =
        gameOverRef.current =
          null;
      goodRef.current = [];
      greatRef.current = [];
      excellentRef.current = [];
      comboRef.current = [];
    };
  }, [enabled]);

  function play(
    buffer: AudioBuffer | null | undefined,
    bus: AudioBusName = "sfx",
  ) {
    const ctx = ctxRef.current;
    if (!enabled || !ctx || ctx.state === "closed" || !buffer) return;
    playBuffer(ctx, buffer, { output: getAudioBus(bus) ?? undefined });
  }

  function resume() {
    // Browsers start the context suspended until a user gesture occurs.
    if (ctxRef.current) resumeAudioContext();
  }

  function playPop() {
    play(popRef.current);
  }

  function playPlacement() {
    play(trackRef.current);
  }

  function playClearFeedback(cleared: number) {
    const tier = getClearTier(cleared);
    const pool =
      tier === "good"
        ? goodRef.current
        : tier === "great"
          ? greatRef.current
          : tier === "excellent"
            ? excellentRef.current
            : null;
    if (pool?.length)
      play(pool[Math.floor(Math.random() * pool.length)], "voice");

    if (cleared > 0 && comboRef.current.length === COMBO_SOUNDS.length) {
      play(
        comboRef.current[
          Math.min(comboStepRef.current, COMBO_SOUNDS.length - 1)
        ],
      );
      comboStepRef.current += 1;
    }
  }

  function resetComboSound() {
    comboStepRef.current = 0;
  }

  function playGameOver() {
    play(gameOverRef.current);
  }

  function playPopup() {
    play(popupRef.current);
  }

  return {
    resume,
    playPop,
    playPlacement,
    playClearFeedback,
    resetComboSound,
    playGameOver,
    playPopup,
  };
}
