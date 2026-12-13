import { acquireMic, releaseMic } from "./mic";
import { premiumTranscript } from "./premiumStt";

// A stand-in for the browser's SpeechRecognition, built on the microphone and Sarvam speech-to-text (spec OQ-67).
// Used when the browser has no recogniser (or iPhone Safari refuses it with `service-not-allowed`) and premium STT
// is active. It speaks the same event shape as SpeechRecognition, so the recogniser wrapper and the call machine
// need no change. Call only in the browser.
//
// mode "ptt" (calls): a quiet-level detector reports when speech starts and ends and the turn text is a "…"
// placeholder; the call's own recording is sent to POST /api/stt at turn end and replaces it (useCall).
// mode "segments" (owner flow, command listening): each stretch of speech is cut at 900 ms of quiet, sent to
// POST /api/stt, and its text arrives as a final result.

export const RECORDER_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg", "audio/mp4"];
export const pickRecorderType = (): string | null => RECORDER_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? null;

export type RecorderMode = "ptt" | "segments";

const VAD_TICK_MS = 80;
const SPEECH_RMS = 0.03;
const QUIET_RMS = 0.015;
const SPEECH_TICKS = 2;
const SEGMENT_SILENCE_MS = 900;
const PLACEHOLDER = "…";

type Item = { isFinal: boolean; length: number; [i: number]: { transcript: string; confidence: number } };

export function makeRecorderRecognition(mode: RecorderMode) {
  return class RecorderRecognition {
    continuous = true;
    interimResults = true;
    maxAlternatives = 1;
    lang = "hi-IN";
    onresult: ((e: { results: { length: number; [i: number]: Item } }) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    onstart: (() => void) | null = null;
    onspeechstart: (() => void) | null = null;
    onspeechend: (() => void) | null = null;

    private running = false;
    private gen = 0;
    private held = false;
    private ctx: AudioContext | null = null;
    private timer: ReturnType<typeof setInterval> | null = null;
    private speech = false;
    private loud = 0;
    private quietSince = 0;
    private rec: { r: MediaRecorder; chunks: Blob[] } | null = null;
    private finals: string[] = [];
    private pending: Promise<void>[] = [];

    start(): void {
      if (this.running) throw new Error("already started");
      this.running = true;
      this.speech = false;
      this.loud = 0;
      this.quietSince = 0;
      this.finals = [];
      this.gen++;
      void this.open(this.gen);
    }

    private async open(g: number) {
      let stream: MediaStream;
      try {
        stream = await acquireMic();
      } catch {
        if (g !== this.gen) return;
        this.running = false;
        this.onerror?.({ error: "not-allowed" });
        this.onend?.();
        return;
      }
      if (g !== this.gen || !this.running) {
        releaseMic();
        return;
      }
      this.held = true;
      this.onstart?.();
      let vad = false;
      try {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          this.ctx = new Ctx();
          const analyser = this.ctx.createAnalyser();
          analyser.fftSize = 1024;
          this.ctx.createMediaStreamSource(stream).connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);
          this.timer = setInterval(() => {
            analyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (const v of buf) sum += ((v - 128) / 128) ** 2;
            this.level(Math.sqrt(sum / buf.length));
          }, VAD_TICK_MS);
          vad = true;
        }
      } catch {
        vad = false;
      }
      if (mode === "segments") this.startSegment(stream);
      // No level detector: a call turn counts as speech for as long as the button is held.
      if (!vad && mode === "ptt") this.speechBegan();
    }

    private level(rms: number) {
      if (!this.speech) {
        this.loud = rms > SPEECH_RMS ? this.loud + 1 : 0;
        if (this.loud >= SPEECH_TICKS) this.speechBegan();
        return;
      }
      if (rms >= QUIET_RMS) {
        this.quietSince = 0;
        return;
      }
      const t = performance.now();
      if (this.quietSince === 0) this.quietSince = t;
      else if (mode === "segments" && t - this.quietSince >= SEGMENT_SILENCE_MS) this.endSegment();
    }

    private speechBegan() {
      if (this.speech) return;
      this.speech = true;
      this.quietSince = 0;
      this.onspeechstart?.();
      if (mode === "ptt") this.emit([{ text: PLACEHOLDER, isFinal: false }]);
    }

    private emit(items: { text: string; isFinal: boolean }[]) {
      const results: { length: number; [i: number]: Item } = { length: items.length };
      items.forEach((it, i) => {
        results[i] = { isFinal: it.isFinal, length: 1, 0: { transcript: it.text, confidence: 0 } };
      });
      this.onresult?.({ results });
    }

    private startSegment(stream: MediaStream) {
      try {
        const mimeType = pickRecorderType();
        if (!mimeType) return;
        const r = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 });
        const chunks: Blob[] = [];
        r.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        r.start();
        this.rec = { r, chunks };
      } catch {
        this.rec = null;
      }
    }

    // Segments: the speech so far is sent for transcription and a fresh recording starts.
    private endSegment() {
      this.speech = false;
      this.loud = 0;
      this.quietSince = 0;
      this.onspeechend?.();
      const cur = this.rec;
      this.rec = null;
      if (!cur || cur.r.state === "inactive") return;
      const g = this.gen;
      const stream = cur.r.stream;
      const lang = this.lang === "en-IN" ? "en-IN" : "hi-IN";
      const done = new Promise<void>((resolve) => {
        cur.r.onstop = () => {
          const blob = cur.chunks.length > 0 ? new Blob(cur.chunks, { type: cur.r.mimeType }) : null;
          if (!blob) return resolve();
          void premiumTranscript(blob, lang).then((out) => {
            if (out && g === this.gen) {
              this.finals.push(out.text);
              this.emit(this.finals.map((text) => ({ text, isFinal: true })));
            }
            resolve();
          });
        };
        try {
          cur.r.stop();
        } catch {
          resolve();
        }
      });
      this.pending.push(done);
      if (this.running) this.startSegment(stream);
    }

    private teardown() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      void this.ctx?.close().catch(() => undefined);
      this.ctx = null;
      if (this.held) releaseMic();
      this.held = false;
    }

    stop(): void {
      if (!this.running) return;
      this.running = false;
      if (mode === "ptt") {
        if (this.speech) {
          this.onspeechend?.();
          this.emit([{ text: PLACEHOLDER, isFinal: true }]);
        }
        this.speech = false;
        this.teardown();
        this.onend?.();
        return;
      }
      if (this.speech) this.endSegment();
      else this.discardRecording();
      const g = this.gen;
      void Promise.all(this.pending).then(() => {
        this.pending = [];
        if (g !== this.gen) return;
        this.teardown();
        this.onend?.();
      });
    }

    abort(): void {
      this.gen++;
      this.running = false;
      this.speech = false;
      this.discardRecording();
      this.pending = [];
      this.teardown();
      this.onend?.();
    }

    private discardRecording() {
      const cur = this.rec;
      this.rec = null;
      try {
        if (cur && cur.r.state !== "inactive") cur.r.stop();
      } catch {
        // Ignored.
      }
    }
  };
}
