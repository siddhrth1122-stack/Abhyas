import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRecognizer } from "../src/lib/voice/recognizer";
import { missingVoiceSupport, setRecorderFallback } from "../src/lib/voice/support";

// Spec OQ-67: with premium STT active the browser's own recogniser is optional. A fake browser with no
// SpeechRecognition, a fake microphone and a fake MediaRecorder.

let level = 0.5; // the microphone level the fake analyser reports (0 to 1)
let tracksStopped = 0;

class FakeAnalyser {
  fftSize = 0;
  getByteTimeDomainData(buf: Uint8Array) {
    for (let i = 0; i < buf.length; i++) buf[i] = 128 + Math.round((i % 2 === 0 ? level : -level) * 127);
  }
  connect() {}
}
class FakeAudioContext {
  createAnalyser() {
    return new FakeAnalyser();
  }
  createMediaStreamSource() {
    return { connect() {} };
  }
  async close() {}
}
class FakeRecorder {
  static isTypeSupported = (t: string) => t === "audio/mp4";
  state = "inactive";
  mimeType = "audio/mp4";
  stream: unknown;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(stream: unknown) {
    this.stream = stream;
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["audio-bytes"]) });
    queueMicrotask(() => this.onstop?.());
  }
}

const stream = { active: true, getTracks: () => [{ stop: () => tracksStopped++ }] };

function fakeBrowser(opts: { sr?: unknown } = {}) {
  vi.stubGlobal("window", { location: { search: "" }, SpeechRecognition: opts.sr, AudioContext: FakeAudioContext, isSecureContext: true, speechSynthesis: {} });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: async () => stream } });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("performance", { now: () => Date.now() });
}

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  level = 0.5;
  tracksStopped = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  setRecorderFallback(false);
});

describe("support check", () => {
  it("browser recognition is required without premium STT and optional with it", () => {
    fakeBrowser();
    setRecorderFallback(false);
    expect(missingVoiceSupport()).toContain("stt");
    setRecorderFallback(true);
    expect(missingVoiceSupport()).not.toContain("stt");
  });
  it("stays required when the browser cannot record", () => {
    fakeBrowser();
    vi.stubGlobal("MediaRecorder", undefined);
    setRecorderFallback(true);
    expect(missingVoiceSupport()).toContain("stt");
  });
});

describe("call turns (ptt mode) with no SpeechRecognition", () => {
  it("reports speech and gives a placeholder text, then a final one on stop", async () => {
    fakeBrowser();
    setRecorderFallback(true);
    const events: string[] = [];
    const rec = createRecognizer(
      {
        onRunning: (r) => events.push(r ? "running" : "stopped"),
        onSpeechStart: () => events.push("speechstart"),
        onSpeechEnd: () => events.push("speechend"),
        onResult: (r) => events.push(`${r.isFinal ? "final" : "interim"}:${r.text}`),
        onError: (e) => events.push(`error:${e.code}`),
      },
      { fallbackMode: "ptt" },
    );
    rec.start("hi-IN");
    await tick(400);
    rec.stop();
    await tick(10);
    expect(events).toEqual(["running", "speechstart", "interim:…", "speechend", "final:…", "stopped"]);
    expect(tracksStopped).toBe(1);
  });
  it("gives no result when nothing was said", async () => {
    fakeBrowser();
    setRecorderFallback(true);
    level = 0;
    const events: string[] = [];
    const rec = createRecognizer({ onResult: () => events.push("result"), onSpeechStart: () => events.push("speechstart") }, { fallbackMode: "ptt" });
    rec.start("en-IN");
    await tick(400);
    rec.stop();
    await tick(10);
    expect(events).toEqual([]);
  });
});

describe("listening screens (segments mode)", () => {
  it("cuts speech at 900 ms of quiet, sends it to /api/stt and gives the transcript as a final result", async () => {
    fakeBrowser();
    setRecorderFallback(true);
    const sent: { mime: string; name: string }[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: FormData }) => {
      const f = init.body.get("audio") as File;
      sent.push({ mime: f.type, name: f.name });
      return Response.json({ text: "naya hotel Kesar", confidence: null, source: "sarvam" });
    });
    const results: string[] = [];
    const rec = createRecognizer({ onResult: (r) => results.push(`${r.isFinal}:${r.text}`) });
    rec.start("hi-IN");
    await tick(300);
    level = 0;
    await tick(1500);
    expect(results).toEqual(["true:naya hotel Kesar"]);
    expect(sent).toEqual([{ mime: "audio/mp4", name: "turn.m4a" }]);
    rec.stop();
    await tick(10);
  });
});

describe("service-not-allowed on iPhone Safari", () => {
  class RefusingSR {
    continuous = false;
    interimResults = false;
    maxAlternatives = 0;
    lang = "";
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    onstart: (() => void) | null = null;
    onspeechstart: (() => void) | null = null;
    onspeechend: (() => void) | null = null;
    start() {
      queueMicrotask(() => this.onerror?.({ error: "service-not-allowed" }));
    }
    stop() {}
    abort() {}
  }
  it("switches to the recorder instead of the mic error when premium STT is active", async () => {
    fakeBrowser({ sr: RefusingSR });
    setRecorderFallback(true);
    const events: string[] = [];
    const rec = createRecognizer({ onRunning: (r) => events.push(r ? "running" : "stopped"), onError: (e) => events.push(`error:${e.code}`), onSpeechStart: () => events.push("speechstart") }, { fallbackMode: "ptt" });
    rec.start("hi-IN");
    await tick(400);
    expect(events).toEqual(["running", "speechstart"]);
    expect(rec.wanted).toBe(true);
    rec.stop();
  });
  it("still reports the mic error when premium STT is not active", async () => {
    fakeBrowser({ sr: RefusingSR });
    setRecorderFallback(false);
    const events: string[] = [];
    const rec = createRecognizer({ onError: (e) => events.push(`${e.kind}:${e.code}`) });
    rec.start("hi-IN");
    await tick(50);
    expect(events).toEqual(["mic:service-not-allowed"]);
  });
});
