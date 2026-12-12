import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// AC-72 (spec-clarifications.md 14.4, PM-75): speak() resolves only when the last utterance's end or error event
// has fired and speechSynthesis is no longer speaking or pending (poll 100 ms, cap 15,000 ms); cancel() resolves
// it at once.

type Utt = { text: string; onstart: (() => void) | null; onend: (() => void) | null; onerror: (() => void) | null };

class StubSynthesis {
  speaking = false;
  pending = false;
  spoken: Utt[] = [];
  getVoices() {
    return [{ lang: "hi-IN", name: "Google हिन्दी", voiceURI: "hi-1" }];
  }
  speak(u: Utt) {
    this.spoken.push(u);
    this.speaking = true;
  }
  cancel() {}
  addEventListener() {}
  removeEventListener() {}
}

class StubUtterance {
  lang = "";
  voice: unknown = null;
  pitch = 1;
  rate = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

let stub: StubSynthesis;
let synth: typeof import("../src/lib/voice/synth");

beforeEach(async () => {
  vi.useFakeTimers();
  stub = new StubSynthesis();
  vi.stubGlobal("window", { speechSynthesis: stub });
  vi.stubGlobal("SpeechSynthesisUtterance", StubUtterance);
  synth = await import("../src/lib/voice/synth");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Starts speak() on one sentence and returns a flag that turns true when the promise resolves.
async function start() {
  const state = { done: false };
  void synth.speak({ roman: "Namaste ji.", deva: null }, "app", "hi-IN").then(() => {
    state.done = true;
  });
  await vi.advanceTimersByTimeAsync(0);
  expect(stub.spoken).toHaveLength(1);
  return { state, u: stub.spoken[0] };
}

describe("AC-72 speak() waits until speech has really finished", () => {
  it("(a) onend with speaking still true: resolves once speaking goes false 1,500 ms later", async () => {
    const { state, u } = await start();
    u.onstart?.();
    u.onend?.();
    setTimeout(() => (stub.speaking = false), 1500);
    await vi.advanceTimersByTimeAsync(1400);
    expect(state.done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(state.done).toBe(true);
  });

  it("(b) onerror before onstart: same", async () => {
    const { state, u } = await start();
    u.onerror?.();
    setTimeout(() => (stub.speaking = false), 1500);
    await vi.advanceTimersByTimeAsync(1400);
    expect(state.done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    expect(state.done).toBe(true);
  });

  it("(c) speaking stays true: resolves at 15,000 ms after the event, not at 14,900", async () => {
    const { state, u } = await start();
    u.onend?.();
    await vi.advanceTimersByTimeAsync(14900);
    expect(state.done).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(state.done).toBe(true);
  });

  it("(d) cancel() during the wait resolves it at once", async () => {
    const { state, u } = await start();
    u.onend?.();
    await vi.advanceTimersByTimeAsync(500);
    expect(state.done).toBe(false);
    synth.cancel();
    await vi.advanceTimersByTimeAsync(0);
    expect(state.done).toBe(true);
  });

  it("(e) speaking and pending false at the event: resolves without waiting a poll", async () => {
    const { state, u } = await start();
    stub.speaking = false;
    stub.pending = false;
    u.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(state.done).toBe(true);
  });
});

describe("unlockAudio (spec OQ-62)", () => {
  it("does not throw when Audio and speechSynthesis are missing", async () => {
    const { unlockAudio } = await import("@/lib/voice/synth");
    expect(() => unlockAudio()).not.toThrow();
  });
});
