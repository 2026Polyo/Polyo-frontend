import { useEffect, useRef } from "react";
import type { FeedbackCell } from "../features/themes";
import {
  getAudioContext,
  loadAudioBuffer,
  resumeAudioContext,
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
  const comboRef = useRef<AudioBuffer[]>([]);
  const comboStepRef = useRef(0);
  const gameOverRef = useRef<AudioBuffer | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    let disposed = false;
    ctxRef.current = ctx;
    // Cached per context, so remounting a screen reuses the decoded buffers.
    const decode = (url: string) => loadAudioBuffer(ctx, url);
    decode(trackSound)
      .then((decoded) => {
        if (!disposed) trackRef.current = decoded;
      })
      .catch(() => undefined);
    decode(popSound)
      .then((decoded) => {
        if (!disposed) popRef.current = decoded;
      })
      .catch(() => undefined);
    decode(popupSound)
      .then((decoded) => {
        if (!disposed) popupRef.current = decoded;
      })
      .catch(() => undefined);
    Promise.all([decode(goodM), decode(goodFm)])
      .then((buffers) => {
        if (!disposed) goodRef.current = buffers;
      })
      .catch(() => undefined);
    Promise.all([decode(greatM), decode(greatFm)])
      .then((buffers) => {
        if (!disposed) greatRef.current = buffers;
      })
      .catch(() => undefined);
    Promise.all([decode(excellentM), decode(excellentFm)])
      .then((buffers) => {
        if (!disposed) excellentRef.current = buffers;
      })
      .catch(() => undefined);
    Promise.all(COMBO_SOUNDS.map(decode))
      .then((buffers) => {
        if (!disposed) comboRef.current = buffers;
      })
      .catch(() => undefined);
    decode(gameOverSound)
      .then((decoded) => {
        if (!disposed) gameOverRef.current = decoded;
      })
      .catch(() => undefined);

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

  function play(buffer: AudioBuffer | null | undefined) {
    const ctx = ctxRef.current;
    if (!enabled || !ctx || ctx.state === "closed" || !buffer) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.start();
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
    if (pool?.length) play(pool[Math.floor(Math.random() * pool.length)]);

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
