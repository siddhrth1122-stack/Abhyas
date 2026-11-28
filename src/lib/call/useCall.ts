"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { postJson } from "../client/api";
import { logEvent } from "../client/log";
import type { Lang, Persona, Situation, Turn } from "../types";
import { createRecognizer, type Recognizer, type RecognizerLang } from "../voice/recognizer";
import { cancel as cancelSpeech, speak } from "../voice/synth";
import { type CallEffect, type CallEvent, type CallState, type TimerEvent, callReducer, createCallState } from "./callMachine";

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
          break;
        case "stopRecognizer":
          recRef.current?.stop();
          break;
        case "speak": {
          const id = effect.speakId;
          const v = s.persona.voice;
          void speak(effect.line, { pitch: v.pitch, rate: v.rate }, v.prefer, {
            onStart: () => dispatch({ type: "SPEECH_STARTED", now: performance.now(), speakId: id }),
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
          if (optsRef.current.llmGuest) {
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
    const tick = setInterval(() => setNow(nowMs()), 250);
    const timerMap = timers.current;
    return () => {
      live.current = false;
      clearInterval(tick);
      for (const id of timerMap.values()) clearTimeout(id);
      timerMap.clear();
      recRef.current?.stop();
      recRef.current = null;
      cancelSpeech();
    };
  }, [dispatch]);

  return { state, now, send };
}
