import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeAudioContext } from "./audioTestContext";
import { loadAudioBuffer } from "../audio/bufferCache";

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

describe("shared audio buffer cache", () => {
  it("fetches and decodes each URL once per context", async () => {
    const { ctx } = fakeAudioContext();
    const decode = vi.fn(async () => ctx.createBuffer(1, 8, ctx.sampleRate));
    Object.assign(ctx, { decodeAudioData: decode });
    const fetcher = vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
    vi.stubGlobal("fetch", fetcher);
    const [a, b] = await Promise.all([loadAudioBuffer(ctx, "pop.mp3"), loadAudioBuffer(ctx, "pop.mp3")]);
    expect(a).toBe(b);
    expect(await loadAudioBuffer(ctx, "pop.mp3")).toBe(a);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(decode).toHaveBeenCalledOnce();
    await loadAudioBuffer(fakeAudioContext().ctx, "pop.mp3").catch(() => undefined);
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
