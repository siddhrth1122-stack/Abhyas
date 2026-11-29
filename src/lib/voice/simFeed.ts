// Sim speech feed (spec 4.15, D-42). Used only in builds made with NEXT_PUBLIC_SIM_SPEECH=1 (`npm run test:sim`);
// never in the Docker build or on the live link. It replaces the browser recogniser and speech synthesis with
// objects of the same interfaces (SpeechRecognition, speechSynthesis, SpeechSynthesisUtterance), so
// recognizer.ts, synth.ts and everything above them run unchanged. Tests drive it through `window.__abhyaasSim`.

export type SimSayOpts = { confidence?: number; wordMs?: number };
export type SimRole = "guest" | "app" | "coach";
export type SimApi = {
  say(text: string, opts?: SimSayOpts): Promise<void>;
  spoken: { role: SimRole; text: string }[];
  events: { event: string; t: number; data: Record<string, unknown> }[];
  // Times the recogniser was running while an utterance was spoken (4.15 common check "headphones off").
  overlaps: number;
  // Test-only timing log and Chrome quirks (spec-clarifications.md 14.4).
  timeline: { ev: "rec_start" | "rec_end" | "utt_start" | "utt_end"; t: number }[];
  quirks: { earlyEndMs: number; errorFirst: boolean };
};

type Alt = { transcript: string; confidence: number };
type Item = { text: string; isFinal: boolean; confidence: number };

let api: SimApi | null = null;
let running: SimRecognition | null = null;
let currentRole: SimRole = "app";
let speakingNow = false;

class SimRecognition {
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  lang = "";
  onresult: ((e: { results: { length: number; [i: number]: { isFinal: boolean; length: number; [i: number]: Alt } } }) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  private state: "idle" | "starting" | "running" | "ending" = "idle";
  finals: Item[] = [];

  start() {
    if (this.state !== "idle") throw new DOMException("already started", "InvalidStateError");
    this.state = "starting";
    this.finals = [];
    setTimeout(() => {
      if (this.state !== "starting") return;
      this.state = "running";
      running = this;
      api?.timeline.push({ ev: "rec_start", t: performance.now() });
      if (speakingNow && api) api.overlaps++;
      this.onstart?.();
    }, 5);
  }
  stop() {
    this.end();
  }
  abort() {
    this.end();
  }
  private end() {
    if (this.state === "idle" || this.state === "ending") return;
    const wasRunning = this.state === "running";
    this.state = "ending";
    if (running === this) running = null;
    if (wasRunning) api?.timeline.push({ ev: "rec_end", t: performance.now() });
    setTimeout(() => {
      this.state = "idle";
      this.onend?.();
    }, 5);
  }
  emit(items: Item[]) {
    const results = items.map((i) => {
      const r = [{ transcript: i.text, confidence: i.confidence }] as unknown as { isFinal: boolean; length: number; [i: number]: Alt };
      r.isFinal = i.isFinal;
      return r;
    });
    this.onresult?.({ results });
  }
}

class SimUtterance {
  text: string;
  lang = "";
  voice: unknown = null;
  pitch = 1;
  rate = 1;
  volume = 1;
  onstart: ((e: unknown) => void) | null = null;
  onend: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  timer: ReturnType<typeof setTimeout> | null = null;
  earlyTimer: ReturnType<typeof setTimeout> | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

const VOICES = [
  { lang: "hi-IN", name: "Google हिन्दी", voiceURI: "sim-hi-1", localService: false, default: false },
  { lang: "hi-IN", name: "Sim Hindi 2", voiceURI: "sim-hi-2", localService: true, default: false },
  { lang: "en-IN", name: "Sim English India", voiceURI: "sim-en-in", localService: true, default: false },
  { lang: "en-GB", name: "Sim English UK", voiceURI: "sim-en-gb", localService: true, default: false },
  { lang: "en-US", name: "Sim English US", voiceURI: "sim-en-us", localService: true, default: true },
];

class SimSynthesis extends EventTarget {
  private queue: SimUtterance[] = [];
  private cur: SimUtterance | null = null;
  private curStarted = false;
  get speaking() {
    return this.cur !== null;
  }
  get pending() {
    return this.queue.length > 0;
  }
  get paused() {
    return false;
  }
  getVoices() {
    return VOICES;
  }
  speak(u: SimUtterance) {
    this.queue.push(u);
    if (!this.cur) this.next();
  }
  cancel() {
    this.queue = [];
    if (this.cur?.timer) clearTimeout(this.cur.timer);
    if (this.cur?.earlyTimer) clearTimeout(this.cur.earlyTimer);
    if (this.cur && this.curStarted) api?.timeline.push({ ev: "utt_end", t: performance.now() });
    this.cur = null;
    this.curStarted = false;
    speakingNow = false;
  }
  pause() {}
  resume() {}
  private next() {
    const u = this.queue.shift();
    if (!u) {
      speakingNow = false;
      return;
    }
    this.cur = u;
    speakingNow = true;
    // 40 ms per word, minimum 200 ms (4.15).
    const ms = Math.max(200, 40 * u.text.split(/\s+/).filter(Boolean).length);
    api?.spoken.push({ role: currentRole, text: u.text });
    if (running && api) api.overlaps++;
    const q = api?.quirks ?? { earlyEndMs: 0, errorFirst: false };
    u.timer = setTimeout(() => {
      // Quirk errorFirst: onerror before onstart, then the utterance still plays to its end without onend.
      if (q.errorFirst) u.onerror?.({});
      u.onstart?.({});
      this.curStarted = true;
      api?.timeline.push({ ev: "utt_start", t: performance.now() });
      // Quirk earlyEndMs: onend fires that many ms before the audio stops; `speaking` stays true until then.
      const early = !q.errorFirst && q.earlyEndMs > 0;
      if (early) u.earlyTimer = setTimeout(() => u.onend?.({}), Math.max(0, ms - q.earlyEndMs));
      u.timer = setTimeout(() => {
        this.cur = null;
        this.curStarted = false;
        api?.timeline.push({ ev: "utt_end", t: performance.now() });
        if (!q.errorFirst && !early) u.onend?.({});
        this.next();
      }, ms);
    }, 0);
  }
}

// The role of the utterances synth.ts is about to speak, for `__abhyaasSim.spoken`.
export function simSetRole(role: SimRole): void {
  currentRole = role;
}

function say(text: string, opts: SimSayOpts = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const inst = running;
    if (!inst) return reject(new Error("mic_off"));
    const confidence = opts.confidence ?? 0.9;
    const wordMs = opts.wordMs ?? 150;
    const words = text.split(/\s+/).filter(Boolean);
    const finals = inst.finals;
    inst.onspeechstart?.();
    let i = 0;
    const tick = () => {
      // The recogniser stopped while emitting (for example the Hard interruption): stop and resolve.
      if (running !== inst) return resolve();
      i++;
      if (i <= words.length) {
        inst.emit([...finals, { text: words.slice(0, i).join(" "), isFinal: false, confidence: 0 }]);
        setTimeout(tick, wordMs);
      } else {
        finals.push({ text, isFinal: true, confidence });
        inst.emit([...finals]);
        inst.onspeechend?.();
        resolve();
      }
    };
    setTimeout(tick, wordMs);
  });
}

// Installs the feed once per page load. Call only in the browser.
export function installSimFeed(): void {
  if (api) return;
  const w = window as unknown as Record<string, unknown> & { __abhyaasSim?: SimApi };
  api = { say, spoken: [], events: [], overlaps: 0, timeline: [], quirks: { earlyEndMs: 0, errorFirst: false } };
  w.__abhyaasSim = api;

  // Client log events (2.10) are posted one per request to /api/log; keep a copy in order.
  const origFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      if (String(input).includes("/api/log") && typeof init?.body === "string") {
        for (const e of JSON.parse(init.body).events) api?.events.push(e);
      }
    } catch {
      // Ignored.
    }
    return origFetch(input, init);
  };

  w.SpeechRecognition = SimRecognition;
  w.webkitSpeechRecognition = SimRecognition;
  w.SpeechSynthesisUtterance = SimUtterance;
  Object.defineProperty(window, "speechSynthesis", { value: new SimSynthesis(), configurable: true });
}
