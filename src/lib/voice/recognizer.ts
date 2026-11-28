import { logEvent } from "../client/log";
import { installSimFeed } from "./simFeed";

// Sim speech feed selection (4.15): only in builds made with NEXT_PUBLIC_SIM_SPEECH=1.
if (process.env.NEXT_PUBLIC_SIM_SPEECH === "1" && typeof window !== "undefined") installSimFeed();

// Browser speech recognition wrapper (spec 4.1). Call only in the browser.
// continuous, interim results, one alternative; restarts at once on `onend` while it should be listening.
// Each `result` carries the whole turn so far: all final results since `start()` (across auto restarts)
// joined with spaces, plus the latest interim text. The session text is rebuilt from
// `event.results[0..length-1]` on every event, because Android Chrome may repeat results in one session.

export type RecognizerLang = "hi-IN" | "en-IN";
export type RecognizerResult = { text: string; isFinal: boolean; confidence: number | null; t: number };
export type RecognizerErrorKind = "mic" | "network" | "generic" | "ignore";

export type RecognizerHandlers = {
  onResult?: (r: RecognizerResult) => void;
  onSpeechStart?: (t: number) => void;
  onSpeechEnd?: (t: number) => void;
  onError?: (e: { code: string; kind: RecognizerErrorKind; t: number }) => void;
  // A recogniser session started (true) or ended (false). An auto restart gives false then true.
  onRunning?: (running: boolean, t: number) => void;
};

export type Recognizer = {
  // Starts a new turn. With `keepTurn` the finals so far are kept: push-to-talk pressed again within 1200 ms
  // continues the same turn (4.1, 4.3 PTT rows, PM-36).
  start(lang: RecognizerLang, opts?: { keepTurn?: boolean }): void;
  stop(): void;
  readonly wanted: boolean;
};

type Alt = { transcript: string; confidence: number };
type ResultItem = { isFinal: boolean; length: number; [i: number]: Alt };
type ResultEvent = { results: { length: number; [i: number]: ResultItem } };
type SR = {
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: ResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
};
type SRCtor = new () => SR;

// 4.1 error handling: not-allowed, service-not-allowed and audio-capture go to N3 (mic); network goes to N4;
// no-speech and aborted are ignored (the session restarts). Codes not listed in 4.1 are fatal and go to N4 with
// error.generic (PM-38).
export function classifyRecognizerError(code: string): RecognizerErrorKind {
  if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") return "mic";
  if (code === "network") return "network";
  if (code === "no-speech" || code === "aborted") return "ignore";
  return "generic";
}

function getCtor(): SRCtor | null {
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const nowMs = () => performance.now();

export function createRecognizer(h: RecognizerHandlers, opts: { now?: () => number; ctor?: SRCtor } = {}): Recognizer {
  const now = opts.now ?? nowMs;
  const Ctor = opts.ctor ?? getCtor();
  if (!Ctor) throw new Error("SpeechRecognition is not supported");

  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  let wanted = false;
  let active = false; // a session is running (between start() and onend)
  let ignoreUntilStart = false; // drop events of a session aborted by start()
  let committedFinals: string[] = []; // finals of earlier sessions in this turn
  let committedConf: number[] = [];
  let sessionFinals: string[] = [];
  let sessionConf: number[] = [];

  const tryStart = () => {
    try {
      rec.start();
      active = true;
    } catch {
      // Already started: onend restarts it while wanted.
    }
  };

  rec.onstart = () => {
    active = true;
    ignoreUntilStart = false;
    h.onRunning?.(true, now());
  };

  rec.onresult = (e) => {
    if (ignoreUntilStart) return;
    const finals: string[] = [];
    const conf: number[] = [];
    const interim: string[] = [];
    let lastFinal = false;
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      const alt = r[0];
      if (!alt) continue;
      const text = alt.transcript.trim();
      lastFinal = r.isFinal;
      if (r.isFinal) {
        if (text) finals.push(text);
        if (alt.confidence > 0) conf.push(alt.confidence);
      } else if (text) {
        interim.push(text);
      }
    }
    sessionFinals = finals;
    sessionConf = conf;
    const allConf = [...committedConf, ...sessionConf];
    h.onResult?.({
      text: [...committedFinals, ...sessionFinals, ...interim].join(" "),
      isFinal: lastFinal,
      confidence: allConf.length > 0 ? allConf.reduce((a, b) => a + b, 0) / allConf.length : null,
      t: now(),
    });
  };

  rec.onspeechstart = () => {
    if (!ignoreUntilStart) h.onSpeechStart?.(now());
  };
  rec.onspeechend = () => {
    if (!ignoreUntilStart) h.onSpeechEnd?.(now());
  };

  rec.onerror = (e) => {
    const code = e.error;
    const kind = classifyRecognizerError(code);
    logEvent("recognizer_error", { errorCode: code });
    if (kind === "mic") logEvent("mic_denied", { errorCode: code });
    if (kind !== "ignore") wanted = false;
    h.onError?.({ code, kind, t: now() });
  };

  rec.onend = () => {
    active = false;
    if (!ignoreUntilStart) {
      committedFinals = [...committedFinals, ...sessionFinals];
      committedConf = [...committedConf, ...sessionConf];
    }
    sessionFinals = [];
    sessionConf = [];
    h.onRunning?.(false, now());
    if (wanted) tryStart();
  };

  return {
    start(lang, startOpts = {}) {
      wanted = true;
      if (startOpts.keepTurn) {
        // Keep this turn's finals, including those of a session that has not ended yet.
        committedFinals = [...committedFinals, ...sessionFinals];
        committedConf = [...committedConf, ...sessionConf];
      } else {
        committedFinals = [];
        committedConf = [];
      }
      sessionFinals = [];
      sessionConf = [];
      rec.lang = lang;
      if (active) {
        // A session is still running: drop it; onend starts the new one.
        ignoreUntilStart = true;
        rec.abort();
      } else {
        tryStart();
      }
    },
    stop() {
      wanted = false;
      if (active) rec.stop();
    },
    get wanted() {
      return wanted;
    },
  };
}

// Mic permission check before the first start (4.1). "denied" goes to N3.
export async function checkMicPermission(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  try {
    if (!navigator.permissions?.query) return "unknown";
    const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
    if (status.state === "denied") logEvent("mic_denied", { errorCode: "denied" });
    return status.state;
  } catch {
    return "unknown";
  }
}
