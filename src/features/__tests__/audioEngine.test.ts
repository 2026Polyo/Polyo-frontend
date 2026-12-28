import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeAudioContext } from "./audioTestContext";
import { loadAudioBuffer } from "../audio/bufferCache";
import { playBuffer } from "../audio/playBuffer";
import { createThemeAudioPlayer, NEON_THEME } from "../themes";

async function freshEngine() {
  vi.resetModules();
  return import("../audio/audioEngine");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("app-wide audio context", () => {
  it("creates one context and reuses it across callers", async () => {
    const created: { state: AudioContextState }[] = [];
    vi.stubGlobal("AudioContext", vi.fn(function (this: { state: AudioContextState }) {
      this.state = "suspended";
      created.push(this);
    }));
    const { getAudioContext } = await freshEngine();
    const first = getAudioContext();
    expect(first).not.toBeNull();
    expect(getAudioContext()).toBe(first);
    expect(created).toHaveLength(1);
  });

  it("replaces a context that was closed", async () => {
    vi.stubGlobal("AudioContext", vi.fn(function (this: { state: AudioContextState }) {
      this.state = "running";
    }));
    const { getAudioContext } = await freshEngine();
    const first = getAudioContext() as unknown as { state: AudioContextState };
    first.state = "closed";
    expect(getAudioContext()).not.toBe(first);
  });

  it("returns null without Web Audio or when construction fails", async () => {
    vi.stubGlobal("AudioContext", undefined);
    expect((await freshEngine()).getAudioContext()).toBeNull();
    vi.stubGlobal("AudioContext", vi.fn(function () { throw Error("Too many contexts"); }));
    expect((await freshEngine()).getAudioContext()).toBeNull();
  });

  it("resumes only a suspended context and swallows gesture errors", async () => {
    const resume = vi.fn().mockRejectedValue(Error("Gesture required"));
    vi.stubGlobal("AudioContext", vi.fn(function (this: object) {
      Object.assign(this, { state: "suspended", resume });
    }));
    const { getAudioContext, resumeAudioContext } = await freshEngine();
    resumeAudioContext();
    expect(resume).not.toHaveBeenCalled();
    getAudioContext();
    resumeAudioContext();
    expect(resume).toHaveBeenCalledOnce();
  });
});

describe("deferred context creation", () => {
  it("waits for the first user input, then serves later callers at once", async () => {
    const target = new EventTarget();
    vi.stubGlobal("window", target);
    const construct = vi.fn(function (this: object) {
      Object.assign(this, { state: "running", createGain: () => { throw Error("No gain"); } });
    });
    vi.stubGlobal("AudioContext", construct);
    const { whenAudioContextReady } = await freshEngine();
    const ready = vi.fn();
    const cancelled = vi.fn();
    whenAudioContextReady(ready);
    whenAudioContextReady(cancelled)();
    expect(construct).not.toHaveBeenCalled();

    target.dispatchEvent(new Event("pointerdown"));
    expect(construct).toHaveBeenCalledOnce();
    expect(ready).toHaveBeenCalledOnce();
    expect(cancelled).not.toHaveBeenCalled();

    const late = vi.fn();
    whenAudioContextReady(late);
    expect(late).toHaveBeenCalledWith(ready.mock.calls[0][0]);
    target.dispatchEvent(new Event("keydown"));
    expect(construct).toHaveBeenCalledOnce();
  });
});

describe("volume buses", () => {
  function stubContextWithGains() {
    const gains: { gain: { value: number }; connect: ReturnType<typeof vi.fn> }[] = [];
    const destination = {};
    vi.stubGlobal("AudioContext", vi.fn(function (this: object) {
      Object.assign(this, {
        state: "running", destination,
        createGain: () => { const g = { gain: { value: 1 }, connect: vi.fn() }; gains.push(g); return g; },
      });
    }));
    return { gains, destination };
  }

  it("routes sfx and voice through one master into the destination at unchanged volume", async () => {
    const { gains, destination } = stubContextWithGains();
    const { getAudioBus } = await freshEngine();
    const sfx = getAudioBus("sfx"), voice = getAudioBus("voice");
    const [master] = gains;
    expect(gains).toHaveLength(3);
    expect(master.connect).toHaveBeenCalledWith(destination);
    expect(sfx).not.toBe(voice);
    for (const bus of [sfx, voice]) expect((bus as unknown as typeof master).connect).toHaveBeenCalledWith(master);
    expect(gains.every(g => g.gain.value === 1)).toBe(true);
    getAudioBus("sfx");
    expect(gains).toHaveLength(3);
  });

  it("falls back to the destination when buses cannot be built, and to null without Web Audio", async () => {
    const destination = {};
    vi.stubGlobal("AudioContext", vi.fn(function (this: object) {
      Object.assign(this, { state: "running", destination, createGain: () => { throw Error("No gain"); } });
    }));
    expect((await freshEngine()).getAudioBus("voice")).toBe(destination);
    vi.stubGlobal("AudioContext", undefined);
    expect((await freshEngine()).getAudioBus("sfx")).toBeNull();
  });
});

describe("shared one-shot playback", () => {
  it("connects straight to the output without a gain and starts now", () => {
    const { ctx, sources, gains } = fakeAudioContext();
    const buffer = ctx.createBuffer(1, 8, ctx.sampleRate);
    const output = {} as AudioNode;
    playBuffer(ctx, buffer, { output });
    expect(gains).toHaveLength(0);
    expect(sources[0].buffer).toBe(buffer);
    expect(sources[0].connect).toHaveBeenCalledWith(output);
    expect(sources[0].start).toHaveBeenCalledWith();
    expect(sources[0].playbackRate.value).toBe(1);
  });

  it("applies gain, rate and schedule, then disconnects and notifies when it ends", () => {
    const { ctx, context, sources, gains } = fakeAudioContext();
    const onEnded = vi.fn();
    playBuffer(ctx, ctx.createBuffer(1, 8, ctx.sampleRate), { gain: 0.4, rate: 1.5, when: 3.2, onEnded });
    expect(gains[0].gain.value).toBe(0.4);
    expect(sources[0].connect).toHaveBeenCalledWith(gains[0]);
    expect(gains[0].connect).toHaveBeenCalledWith(context.destination);
    expect(sources[0].playbackRate.value).toBe(1.5);
    expect(sources[0].start).toHaveBeenCalledWith(3.2);
    sources[0].onended?.();
    expect(sources[0].disconnect).toHaveBeenCalledOnce();
    expect(gains[0].disconnect).toHaveBeenCalledOnce();
    expect(onEnded).toHaveBeenCalledOnce();
  });

  it("lets the theme player send its cues to a given bus", () => {
    const { ctx, gains } = fakeAudioContext();
    const bus = {} as AudioNode;
    const player = createThemeAudioPlayer(ctx, NEON_THEME.sounds, () => 0.3, undefined, bus);
    player.play("placement");
    expect(gains[0].connect).toHaveBeenCalledWith(bus);
    player.dispose();
  });
});

describe("shared audio buffer cache", () => {
  it("fetches and decodes each URL once per context", async () => {
    const { ctx } = fakeAudioContext();
    const decode = vi.fn(async () => ctx.createBuffer(1, 8, ctx.sampleRate));
    Object.assign(ctx, { decodeAudioData: decode });
    const fetcher = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    vi.stubGlobal("fetch", fetcher);
    const [a, b] = await Promise.all([loadAudioBuffer(ctx, "sample.mp3"), loadAudioBuffer(ctx, "sample.mp3")]);
    expect(a).toBe(b);
    expect(await loadAudioBuffer(ctx, "sample.mp3")).toBe(a);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(decode).toHaveBeenCalledOnce();
    await loadAudioBuffer(fakeAudioContext().ctx, "sample.mp3").catch(() => undefined);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("evicts a failed load so the next request retries", async () => {
    const { ctx } = fakeAudioContext();
    Object.assign(ctx, { decodeAudioData: async () => ctx.createBuffer(1, 8, ctx.sampleRate) });
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
    vi.stubGlobal("fetch", fetcher);
    await expect(loadAudioBuffer(ctx, "combo1.mp3")).rejects.toThrow("Audio unavailable");
    await expect(loadAudioBuffer(ctx, "combo1.mp3")).resolves.toBeDefined();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
