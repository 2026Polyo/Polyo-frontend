import { describe, expect, it } from "vitest";
import { getCueSources, SHARED_CUES } from "../audio/sharedCues";
import { pickCueNote } from "../audio/pickCueNote";
import type { SoundCue } from "../audio/types";

const buffer = (id: number) => ({ id }) as unknown as AudioBuffer;

describe("shared sound registry", () => {
  it("plays mastered assets at unity and routes only spoken praise to the voice bus", () => {
    for (const [event, cue] of Object.entries(SHARED_CUES)) {
      expect(cue.bus ?? "sfx").toBe(event.startsWith("clear") ? "voice" : "sfx");
      expect(cue.volume).toBe(1);
    }
  });

  it("declares two praise voices per tier and eight combo steps in order", () => {
    for (const event of ["clearGood", "clearGreat", "clearExcellent"] as const)
      expect(getCueSources(SHARED_CUES[event])).toHaveLength(2);
    const combo = SHARED_CUES.combo;
    expect(combo.kind).toBe("sequence");
    expect(getCueSources(combo)).toHaveLength(8);
    expect(getCueSources(SHARED_CUES.placement)).toHaveLength(1);
  });
});

describe("picking a note from loaded slots", () => {
  it("plays sequence steps in order, repeats the last, and skips a failed step", () => {
    const cue: SoundCue = { kind: "sequence", sources: ["1", "2", "3"], volume: 1 };
    const slots = [buffer(1), null, buffer(3)];
    expect(pickCueNote(cue, slots, { step: 0 })?.buffer).toBe(slots[0]);
    expect(pickCueNote(cue, slots, { step: 1 })).toBeNull();
    expect(pickCueNote(cue, slots, { step: 9 })?.buffer).toBe(slots[2]);
    expect(pickCueNote(cue, [], { step: 0 })).toBeNull();
  });

  it("picks among the recordings that loaded and applies the cue rate", () => {
    const cue: SoundCue = { kind: "files", sources: ["m", "fm"], volume: 1, rate: 1.2 };
    const loaded = buffer(2);
    expect(pickCueNote(cue, [null, loaded], { random: () => 0 })).toEqual({ buffer: loaded, rate: 1.2 });
    expect(pickCueNote(cue, [null, null])).toBeNull();
    const both = [buffer(1), buffer(2)];
    expect(pickCueNote(cue, both, { random: () => 0.99 })?.buffer).toBe(both[1]);
  });

  it("plays one recording at a chosen pitch, or at 1 without pitches", () => {
    const pitched: SoundCue = { kind: "file", src: "meow", volume: 1, playbackRates: [0.8, 1, 1.25] };
    const only = buffer(1);
    expect(pickCueNote(pitched, [only], { random: () => 0.99 })).toEqual({ buffer: only, rate: 1.25 });
    expect(pickCueNote({ kind: "file", src: "sample", volume: 1 }, [only])).toEqual({ buffer: only, rate: 1 });
    expect(pickCueNote(pitched, [null])).toBeNull();
  });
});
