/** sfx: placement, clear, combo, UI. voice: spoken clear praise. Both feed master. */
export type AudioBusName = "sfx" | "voice";

/** One recording. `playbackRates` picks a pitch per play. */
export interface FileSoundCue {
  kind: "file";
  src: string;
  volume: number;
  playbackRates?: readonly number[];
  bus?: AudioBusName;
}

/** Several recordings; each play picks one at random. */
export interface FilesSoundCue {
  kind: "files";
  sources: readonly string[];
  volume: number;
  rate?: number;
  bus?: AudioBusName;
}

/** Recordings played by step (combo 1, 2, ...); steps past the end repeat the last one. */
export interface SequenceSoundCue {
  kind: "sequence";
  sources: readonly string[];
  volume: number;
  bus?: AudioBusName;
}

export type FileCue = FileSoundCue | FilesSoundCue;
export type SoundCue = FileCue | SequenceSoundCue;
