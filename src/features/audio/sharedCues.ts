import trackSound from "../../asset/sound/track.mp3";
import popSound from "../../asset/sound/pop.mp3";
import popupSound from "../../asset/sound/popup.mp3";
import goodM from "../../asset/sound/good_m.wav";
import goodFm from "../../asset/sound/good_fm.wav";
import greatM from "../../asset/sound/great_m.wav";
import greatFm from "../../asset/sound/great_fm.wav";
import excellentM from "../../asset/sound/exellent_m.wav";
import excellentFm from "../../asset/sound/exellent_fm.wav";
import combo1 from "../../asset/sound/combo1.mp3";
import combo2 from "../../asset/sound/combo2.mp3";
import combo3 from "../../asset/sound/combo3.mp3";
import combo4 from "../../asset/sound/combo4.mp3";
import combo5 from "../../asset/sound/combo5.mp3";
import combo6 from "../../asset/sound/combo6.mp3";
import combo7 from "../../asset/sound/combo7.mp3";
import combo8 from "../../asset/sound/combo8.mp3";
import gameOverSound from "../../asset/sound/game_over.mp3";
import type { SoundCue } from "./types";

export type SharedSoundEvent =
  | "placement"
  | "pop"
  | "popup"
  | "gameOver"
  | "clearGood"
  | "clearGreat"
  | "clearExcellent"
  | "combo";

/**
 * Sounds every theme shares. A theme may replace only `placement` and add its
 * own clear sound; see `routeThemeAudio`. Volume 1 keeps the original loudness.
 */
export const SHARED_CUES: Readonly<Record<SharedSoundEvent, SoundCue>> = {
  placement: { kind: "file", src: trackSound, volume: 1 },
  pop: { kind: "file", src: popSound, volume: 1 },
  popup: { kind: "file", src: popupSound, volume: 1 },
  gameOver: { kind: "file", src: gameOverSound, volume: 1 },
  clearGood: { kind: "files", sources: [goodM, goodFm], volume: 1, bus: "voice" },
  clearGreat: { kind: "files", sources: [greatM, greatFm], volume: 1, bus: "voice" },
  clearExcellent: {
    kind: "files",
    sources: [excellentM, excellentFm],
    volume: 1,
    bus: "voice",
  },
  combo: {
    kind: "sequence",
    sources: [combo1, combo2, combo3, combo4, combo5, combo6, combo7, combo8],
    volume: 1,
  },
};

/** URLs a cue needs, in slot order. */
export function getCueSources(cue: SoundCue): readonly string[] {
  return cue.kind === "file" ? [cue.src] : cue.sources;
}
