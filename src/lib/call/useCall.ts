"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { postJson } from "../client/api";
import { logEvent } from "../client/log";
import type { Lang, Persona, Situation, Turn, TtsRole } from "../types";
import { createRecognizer, type Recognizer, type RecognizerLang } from "../voice/recognizer";
import { cancel as cancelSpeech, speak } from "../voice/synth";
import {
  type CallEffect,
  type CallEvent,
  type CallState,
  type PremiumTranscript,
  type TimerEvent,
  callReducer,
  createCallState,
} from "./callMachine";

// React hook that runs the call machine (4.3): executes its effects, owns the timers (setTimeout with the
// 4.4 times), and wires the browser recogniser and speech synthesis (spec 2.4). Keyless replies come from the
// scripted engine inside the machine. With the LLM active, replies come from POST /api/guest/reply (T15).

// Client abort for the guest reply (4.4: 9,000 ms client, 8,000 ms server).
export const GUEST_CLIENT_TIMEOUT_MS = 9000;

export type LlmReplyKind = "pushback" | "escalate" | "insist" | "accept" | "unhappy_close" | "other";
type GuestReplyBody = { text: string; deva: string | null; kind: LlmReplyKind; source: "llm" };
type ReplyReadyInput = Omit<Extract<CallEvent, { type: "REPLY_READY" }>, "now">;

// 5.1 user message: the conversation "excluding unclear turns" (unclear staff turns and the guest's unclear lines).
export function turnsForLlm(turns: Turn[]): { speaker: "staff" | "guest"; text: string }[] {
  return turns
    .filter((t) => !(t.speaker === "staff" && t.status === "unclear") && !(t.speaker === "guest" && t.kind === "unclear"))
    .map((t) => ({ speaker: t.speaker, text: t.text }));
}

// 5.1: the client counts pushbacks, escalations and insists. Scripted replies are counted in the engine
// state; LLM replies are counted from `llmKinds` (staff turn id -> reply kind) for the staff turns still in
// the call, so "Yeh nahi bola" (which removes the turn) keeps the counts in step.
export function guestCounters(state: CallState, llmKinds: Map<string, LlmReplyKind>) {
  const c = {
    pushbacksDone: state.engineState.pushbacksDone,
    escalationsUsed: state.engineState.escalationsUsed,
    insistsUsed: state.engineState.insistsUsed,
  };
  for (const t of state.turns) {
    const kind = t.speaker === "staff" ? llmKinds.get(t.id) : undefined;
    if (kind === "pushback") c.pushbacksDone += 1;
    else if (kind === "escalate") c.escalationsUsed += 1;
    else if (kind === "insist") c.insistsUsed += 1;
  }
  return c;
}

// Keyed reply for the staff turn `turnId` (4.3 last note). Any failure, non-200 status or the 9 s client
// abort gives REPLY_READY without `reply` and with replySource "fallback": the machine then uses the scripted
// line (or the D-35 line for an owner persona).
export async function keyedReply(
  state: CallState,
  turnId: string,
  interrupted: boolean,
  lang: Lang,
  llmKinds: Map<string, LlmReplyKind>,
  post: typeof postJson = postJson,
): Promise<ReplyReadyInput> {
  try {
    const body = await post<GuestReplyBody>(
      "/api/guest/reply",
      {
        situationId: state.situation.id,
        personaId: state.persona.id,
        lang,
        turns: turnsForLlm(state.turns),
        state: guestCounters(state, llmKinds),
        interrupted,
      },
      GUEST_CLIENT_TIMEOUT_MS,
    );
    const endReason = body.kind === "accept" ? "guest_closed" : body.kind === "unhappy_close" ? "guest_unhappy" : null;
    llmKinds.set(turnId, body.kind);
    return {
      type: "REPLY_READY",
      turnId,
      reply: { line: { roman: body.text, deva: body.deva }, kind: "llm", ends: endReason !== null, endReason },
      replySource: "llm",
    };
  } catch {
    return { type: "REPLY_READY", turnId, replySource: "fallback" };
  }
}

// Premium STT (T17, D-27). The browser recogniser still gives the live captions and turn timing; the turn is
// also recorded with MediaRecorder and posted to POST /api/stt at turn end. A transcript within the 9 s client
// abort (4.4; the server times out at 8 s and logs `provider_fallback`) replaces the browser transcript for
// that turn. Any failure, or MediaRecorder not starting, keeps the browser transcript.
export const STT_CLIENT_TIMEOUT_MS = 9000;
const STT_SOURCES: readonly PremiumTranscript["source"][] = ["wispr", "sarvam", "elevenlabs", "openai"];

export async function premiumTranscript(
  audio: Blob,
  lang: RecognizerLang,
  fetchImpl: typeof fetch = fetch,
): Promise<PremiumTranscript | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), STT_CLIENT_TIMEOUT_MS);
  try {
    const form = new FormData();
    form.append("audio", audio, audio.type.includes("ogg") ? "turn.ogg" : "turn.webm");
    form.append("lang", lang);
    const res = await fetchImpl("/api/stt", { method: "POST", body: form, signal: ctrl.signal });
    if (!res.ok) return null;
    const body = (await res.json()) as { text?: unknown; confidence?: unknown; source?: unknown };
    // An empty premium transcript does not replace the browser one.
    if (typeof body.text !== "string" || body.text.trim() === "") return null;
    if (!STT_SOURCES.includes(body.source as PremiumTranscript["source"])) return null;
    const confidence = typeof body.confidence === "number" ? body.confidence : null;
    return { text: body.text.trim(), confidence, source: body.source as PremiumTranscript["source"] };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// The call state with the premium transcript in place of the browser text of staff turn `turnId`, so the
// keyed reply request sends it.
export function withPremiumText(state: CallState, turnId: string, stt: PremiumTranscript | null): CallState {
  if (!stt) return state;
  return { ...state, turns: state.turns.map((t) => (t.id === turnId ? { ...t, text: stt.text } : t)) };
}

// TTS role for a persona (spec 2.6 role bullet).
export function ttsRoleFor(p: Persona): TtsRole {
  if (p.englishOnly) return "guest_en";
  return p.gender === "male" ? "guest_male" : "guest_female";
}

const RECORDER_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/ogg"];

// One MediaRecorder per staff turn: started with the recogniser, paused when it stops (push-to-talk can
// continue the turn), and finished at turn end. Every step fails quietly (then the browser transcript is used).
class TurnRecorder {
  private stream: MediaStream | null = null;
  private rec: { r: MediaRecorder; chunks: Blob[] } | null = null;
  private closed = false;

  async open() {
    try {
      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.closed) stream.getTracks().forEach((t) => t.stop());
      else this.stream = stream;
    } catch {
      this.stream = null;
    }
  }

  start(keepTurn: boolean) {
    if (!this.stream) return;
    try {
      if (keepTurn && this.rec?.r.state === "paused") {
        this.rec.r.resume();
        return;
      }
      this.discard();
      const mimeType = RECORDER_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      if (!mimeType) return;
      const r = new MediaRecorder(this.stream, { mimeType });
      const rec = { r, chunks: [] as Blob[] };
      r.ondataavailable = (e) => {
        if (e.data.size > 0) rec.chunks.push(e.data);
      };
      r.start();
      this.rec = rec;
    } catch {
      this.rec = null;
    }
  }

  pause() {
    try {
      if (this.rec?.r.state === "recording") this.rec.r.pause();
    } catch {
      // Ignored.
    }
  }

  finish(): Promise<Blob | null> {
    const rec = this.rec;
    this.rec = null;
    if (!rec || rec.r.state === "inactive") return Promise.resolve(null);
    return new Promise((resolve) => {
      rec.r.onstop = () => resolve(rec.chunks.length > 0 ? new Blob(rec.chunks, { type: rec.r.mimeType }) : null);
      try {
        rec.r.stop();
      } catch {
        resolve(null);
      }
    });
  }

  private discard() {
    const rec = this.rec;
    this.rec = null;
    try {
      if (rec && rec.r.state !== "inactive") rec.r.stop();
    } catch {
      // Ignored.
    }
  }

  close() {
    this.closed = true;
    this.discard();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}

export type EndedCall = { state: CallState; startedAt: string; endedAt: string };

// Distributive Omit so each event keeps its own fields.
type EventInput = CallEvent extends infer E ? (E extends CallEvent ? Omit<E, "now"> : never) : never;

export function useCall(opts: {
  callId: string;
  persona: Persona;
  situation: Situation;
  headphones: boolean;
  recLang: RecognizerLang; // D-4
  lang: Lang; // staff language, sent with keyed requests
  llmGuest: boolean; // /api/config features.llmGuest: replies from POST /api/guest/reply
  premiumStt: boolean; // /api/config features.premiumStt: turn audio to POST /api/stt (T17)
  onEnded: (call: EndedCall) => void;
}) {
  const stateRef = useRef<CallState>(
    createCallState({ callId: opts.callId, persona: opts.persona, situation: opts.situation, headphones: opts.headphones }),
  );
  const [state, setState] = useState<CallState>(stateRef.current);
  const [now, setNow] = useState(0);
  const timers = useRef(new Map<TimerEvent, ReturnType<typeof setTimeout>>());
  const recRef = useRef<Recognizer | null>(null);
  const queue = useRef<CallEvent[]>([]);
  const busy = useRef(false);
  const startedAt = useRef<string | null>(null);
  const live = useRef(true);
  const llmKinds = useRef(new Map<string, LlmReplyKind>());
  const recorder = useRef<TurnRecorder | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const dispatch = useCallback((ev: CallEvent) => {
    if (!live.current) return;
    queue.current.push(ev);
    if (busy.current) return;
    busy.current = true;
    try {
      while (queue.current.length > 0) {
        const next = queue.current.shift()!;
        if (next.type === "CALL_START") startedAt.current = new Date().toISOString();
        const step = callReducer(stateRef.current, next);
        stateRef.current = step.state;
        for (const effect of step.effects) run(effect);
      }
    } finally {
      busy.current = false;
    }
    setState(stateRef.current);

    function run(effect: CallEffect) {
      const s = stateRef.current;
      switch (effect.type) {
        case "startRecognizer":
          // PM-36: a push-to-talk press while the turn already has a result continues the same turn.
          recRef.current?.start(optsRef.current.recLang, { keepTurn: s.pushToTalk && s.currentTurn.firstResultAt !== null });
          recorder.current?.start(s.pushToTalk && s.currentTurn.firstResultAt !== null);
          break;
        case "stopRecognizer":
          recRef.current?.stop();
          recorder.current?.pause();
          break;
        case "speak": {
          const id = effect.speakId;
          const v = s.persona.voice;
          void speak(effect.line, { pitch: v.pitch, rate: v.rate }, v.prefer, {
            ttsRole: ttsRoleFor(s.persona),
            onStart: (ttsSource) => dispatch({ type: "SPEECH_STARTED", now: performance.now(), speakId: id, ttsSource }),
          }).then(() => dispatch({ type: "SPEECH_DONE", now: performance.now(), speakId: id }));
          break;
        }
        case "cancelSpeech":
          cancelSpeech();
          break;
        case "setTimer": {
          const old = timers.current.get(effect.event);
          if (old) clearTimeout(old);
          const due = performance.now() + effect.ms;
          const ev = effect.event;
          timers.current.set(
            ev,
            setTimeout(() => {
              timers.current.delete(ev);
              // A timer fires at its due time: never earlier than the machine's guard expects.
              dispatch({ type: ev, now: Math.max(performance.now(), due) });
            }, effect.ms),
          );
          break;
        }
        case "clearTimer": {
          const old = timers.current.get(effect.event);
          if (old) clearTimeout(old);
          timers.current.delete(effect.event);
          break;
        }
        case "requestReply":
          if (recorder.current) {
            // Premium STT first, then the reply from the premium transcript (or the browser one on fallback).
            const rec = recorder.current;
            const { turnId, interrupted } = effect;
            const o = optsRef.current;
            void (async () => {
              const audio = await rec.finish();
              const stt = audio ? await premiumTranscript(audio, o.recLang) : null;
              const ev = o.llmGuest
                ? await keyedReply(withPremiumText(s, turnId, stt), turnId, interrupted, o.lang, llmKinds.current)
                : ({ type: "REPLY_READY", turnId } as const);
              dispatch({ ...ev, now: performance.now(), ...(stt ? { stt } : {}) });
            })();
          } else if (optsRef.current.llmGuest) {
            // Keyed: the machine waits in `thinking`; a late reply for an undone turn is ignored by the machine.
            void keyedReply(s, effect.turnId, effect.interrupted, optsRef.current.lang, llmKinds.current).then((ev) =>
              dispatch({ ...ev, now: performance.now() }),
            );
          } else {
            // Keyless (4.4: the engine is synchronous).
            queue.current.push({ type: "REPLY_READY", now: performance.now(), turnId: effect.turnId });
          }
          break;
        case "saveAttempt":
          optsRef.current.onEnded({
            state: s,
            startedAt: startedAt.current ?? new Date().toISOString(),
            endedAt: new Date().toISOString(),
          });
          break;
        case "log":
          logEvent(effect.event, effect.data);
          break;
      }
    }
  }, []);

  const send = useCallback((ev: EventInput) => dispatch({ ...ev, now: performance.now() } as CallEvent), [dispatch]);

  useEffect(() => {
    live.current = true;
    const nowMs = () => performance.now();
    recRef.current = createRecognizer({
      onResult: (r) => dispatch({ type: "STT_RESULT", now: r.t, text: r.text, isFinal: r.isFinal, confidence: r.confidence }),
      onSpeechStart: (t) => dispatch({ type: "REC_SPEECH_START", now: t }),
      onSpeechEnd: (t) => dispatch({ type: "REC_SPEECH_END", now: t }),
      onRunning: (running, t) => dispatch({ type: running ? "REC_STARTED" : "REC_STOPPED", now: t }),
      onError: (e) => {
        if (e.kind === "mic") dispatch({ type: "MIC_DENIED", now: e.t });
        else if (e.kind !== "ignore") dispatch({ type: "FATAL_ERROR", now: e.t, kind: e.kind });
      },
    });
    if (optsRef.current.premiumStt) {
      const rec = new TurnRecorder();
      recorder.current = rec;
      void rec.open();
    }
    const tick = setInterval(() => setNow(nowMs()), 250);
    const timerMap = timers.current;
    return () => {
      live.current = false;
      clearInterval(tick);
      for (const id of timerMap.values()) clearTimeout(id);
      timerMap.clear();
      recRef.current?.stop();
      recRef.current = null;
      recorder.current?.close();
      recorder.current = null;
      cancelSpeech();
    };
  }, [dispatch]);

  return { state, now, send };
}
