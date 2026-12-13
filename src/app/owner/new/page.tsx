"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice, type Notice } from "@/components/FullScreenNotice";
import { MicIndicator } from "@/components/MicIndicator";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { OwnerChecklist } from "@/components/OwnerChecklist";
import { OwnerPersonaPicker } from "@/components/OwnerPersonaPicker";
import { Waveform } from "@/components/Waveform";
import { postJson, withBiz } from "@/lib/client/api";
import type { Wording } from "@/lib/businessTypes";
import { useBusiness } from "@/lib/client/business";
import { type CopyEntry, type CopyKey, copyEntry, t } from "@/lib/copy";
import { type Command, matchCommand } from "@/lib/detection/commands";
import { containsKeyword, tokens } from "@/lib/detection/normalize";
import { useLang } from "@/lib/lang";
import type { Draft, Lang, Line, PersonaDraft, Situation, Text3 } from "@/lib/types";
import { checkMicPermission, createRecognizer, type Recognizer } from "@/lib/voice/recognizer";
import { isSecure, missingVoiceSupport } from "@/lib/voice/support";
import { cancel as cancelSpeech, onNoHindiVoice, speak } from "@/lib/voice/synth";

// O2 New situation (spec 3.3 O2, 4.13, D-19, D-20, D-21; design O2, 2.2; PM-3, PM-4, PM-13, PM-15).

const RECORD_MAX_MS = 90000; // D-19
const RECORD_SILENCE_MS = 4000; // D-19, once speech has started
const TURN_SILENCE_MS = 2000; // D-19, confirmation and correction turns
const MIC_GUARD_MS = 2000; // D-17, spec-clarifications.md 14.3 (U-6, PM-76)
const FLOW1_CLIENT_TIMEOUT_MS = 31000; // 4.4: 30,000 ms server, 31,000 ms client (PM-54)
const TICK_MS = 250;

type Phase = "describe" | "extracting" | "confirm" | "personasThinking" | "personas" | "saved" | "error";
type VoiceState = "idle" | "listening" | "thinking" | "speaking" | "unclear" | "error";
type Listen = "describe" | "confirm" | "personas" | null;
type ExtractResponse = { draft: Draft; readBack: { text: string; tts: string }; changes: Text3[]; unclear: boolean };

// A spoken copy key (3.5): Hinglish uses its Devanagari form for a Hindi voice.
function spoken(key: CopyKey, lang: Lang, wording: Wording = "hotel"): Line {
  const entry: CopyEntry = copyEntry(key, wording);
  if (lang === "hinglish") return { roman: t(key, lang, {}, wording), deva: entry.hinglishDeva ?? null };
  if (lang === "hi") return { roman: t(key, lang, {}, wording), deva: t(key, lang, {}, wording) };
  return { roman: t(key, lang, {}, wording), deva: null };
}

// Design 1.3: support, secure context, mic permission, in this order.
async function voiceCheck(onMicRetry: () => void): Promise<Notice | null> {
  const missing = missingVoiceSupport();
  if (missing.length > 0) return { kind: "unsupported", missing };
  if (!isSecure()) return { kind: "insecure" };
  if ((await checkMicPermission()) === "denied") return { kind: "mic", onRetry: onMicRetry };
  return null;
}

async function patchJson<T>(url: string, body: unknown, timeoutMs = 10000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(withBiz(url), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`http_${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// 4.10: keepAll, pickEasy, pickMedium, pickHard, or a generated persona's name (normalised, whole tokens).
function pickPersonas(text: string, personas: PersonaDraft[]): PersonaDraft[] | null {
  const c = matchCommand(text, ["keepAll", "pickEasy", "pickMedium", "pickHard"] satisfies Command[]);
  if (c === "keepAll") return personas;
  const byDifficulty = { pickEasy: "easy", pickMedium: "medium", pickHard: "hard" } as const;
  if (c) {
    const p = personas.find((x) => x.difficulty === byDifficulty[c as keyof typeof byDifficulty]);
    return p ? [p] : null;
  }
  const words = tokens(text);
  const named = personas.find((p) => containsKeyword(words, p.name));
  return named ? [named] : null;
}

export default function NewSituationPage() {
  const lang = useLang();
  const { wording } = useBusiness(); // WP-W: "hotel" until /api/me answers
  const cfg = useConfig();
  const router = useRouter();
  const recLang = lang === "en" ? "en-IN" : "hi-IN"; // D-4
  const voiceLang = lang === "en" ? "en-IN" : "hi-IN"; // 4.2 app role: language of the UI

  const [phase, setPhaseState] = useState<Phase>("describe");
  const [vs, setVs] = useState<VoiceState>("idle");
  const [micOn, setMicOn] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [personas, setPersonas] = useState<PersonaDraft[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [noHindiPhase, setNoHindiPhase] = useState<Phase | null>(null);

  const phaseRef = useRef<Phase>("describe");
  const token = useRef(0); // bumped by every new step; stale speech, timers and responses are ignored
  const rec = useRef<Recognizer | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  const listenMode = useRef<Listen>(null);
  const heard = useRef({ text: "", lastAt: 0 });
  const transcript = useRef("");
  const draftRef = useRef<Draft | null>(null);
  const personasRef = useRef<PersonaDraft[]>([]);
  const situationId = useRef<string | null>(null);
  const retryFn = useRef<() => void>(() => undefined);
  const started = useRef(false);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const stopTicker = () => {
    if (ticker.current) clearInterval(ticker.current);
    ticker.current = null;
  };

  // Ends the current step: no more timers, speech or recogniser. Returns the new token.
  const stopAll = () => {
    const my = ++token.current;
    stopTicker();
    listenMode.current = null;
    cancelSpeech();
    rec.current?.stop();
    return my;
  };

  const getRec = () => {
    if (!rec.current) {
      rec.current = createRecognizer({
        onResult: (r) => {
          heard.current = { text: r.text, lastAt: Date.now() };
          if (listenMode.current === "describe") setCaption(r.text);
          if (listenMode.current === "personas") {
            const kept = pickPersonas(r.text, personasRef.current);
            if (kept) keep(kept);
          }
        },
        onRunning: (running) => setMicOn(running),
        onError: (e) => {
          if (e.kind === "ignore") return;
          const mode = listenMode.current;
          stopAll();
          setVs("error");
          const resume = () => void resumeAfterNotice(mode);
          setNotice(
            e.kind === "mic"
              ? { kind: "mic", onRetry: resume }
              : { kind: "error", message: e.kind === "network" ? "error.network" : "error.generic", onRetry: resume },
          );
        },
      });
    }
    return rec.current;
  };

  // Speaks a line with the recogniser off (D-17). Resolves true 300 ms after the speech ends, false if a newer
  // step started meanwhile.
  async function say(line: Line, state: VoiceState, statusText: string | null): Promise<boolean> {
    const my = stopAll();
    setVs(state);
    setStatus(statusText);
    await speak(line, "app", voiceLang);
    if (my !== token.current) return false;
    await new Promise((r) => setTimeout(r, MIC_GUARD_MS));
    return my === token.current;
  }

  function startListening(mode: Exclude<Listen, null>): number {
    const my = stopAll();
    listenMode.current = mode;
    heard.current = { text: "", lastAt: 0 };
    setVs("listening");
    getRec().start(recLang);
    return my;
  }

  // 4.13 step 1 and D-19: up to 90 s, ends on `owner.done`, 4 s after the last result, or at 90 s.
  function listenDescribe() {
    setPhase("describe");
    setCaption("");
    const my = startListening("describe");
    const from = Date.now();
    const tick = () => {
      if (my !== token.current) return;
      const elapsed = Date.now() - from;
      const left = Math.max(0, Math.ceil((RECORD_MAX_MS - elapsed) / 1000));
      setStatus(t("owner.listening", lang, { sec: left }));
      const quiet = heard.current.lastAt > 0 && Date.now() - heard.current.lastAt >= RECORD_SILENCE_MS;
      if (elapsed >= RECORD_MAX_MS || quiet) finishDescribe();
    };
    tick();
    ticker.current = setInterval(tick, TICK_MS);
  }

  async function finishDescribe() {
    if (listenMode.current !== "describe") return;
    const text = heard.current.text.trim();
    stopAll();
    if (text === "") {
      // 4.13 step 2.
      if (await say(spoken("owner.empty", lang), "unclear", t("owner.empty", lang))) listenDescribe();
      return;
    }
    transcript.current = text;
    void extract();
  }

  // 4.13 step 3.
  async function extract() {
    setPhase("extracting");
    const my = stopAll();
    setVs("thinking");
    setStatus(t("owner.thinking", lang));
    let res: ExtractResponse;
    try {
      res = await postJson<ExtractResponse>(
        "/api/owner/extract",
        { transcript: transcript.current, lang, previousDraft: null, correction: null },
        FLOW1_CLIENT_TIMEOUT_MS,
      );
    } catch {
      if (my === token.current) fail(extract);
      return;
    }
    if (my !== token.current) return;
    if (res.unclear) {
      setPhase("describe");
      if (await say(spoken("owner.unclear", lang), "unclear", t("owner.unclear", lang))) listenDescribe();
      return;
    }
    draftRef.current = res.draft;
    setDraft(res.draft);
    setPhase("confirm");
    await readBack(res.readBack);
  }

  // 4.13 step 4 (and step 5 for the changes): read-back, then listen for a confirm or correction turn.
  async function readBack(rb: { text: string; tts: string }) {
    const line: Line = { roman: rb.text, deva: lang === "en" ? null : rb.tts };
    if (await say(line, "speaking", t("owner.confirm", lang))) listenConfirm();
  }

  async function sayUnclearInConfirm() {
    if (await say(spoken("owner.unclear", lang), "speaking", t("owner.confirm", lang))) listenConfirm();
  }

  // 4.13 step 5: the turn ends 2 s after the last result (D-19).
  function listenConfirm() {
    setStatus(t("owner.confirm", lang));
    const my = startListening("confirm");
    ticker.current = setInterval(() => {
      if (my !== token.current) return;
      if (heard.current.lastAt > 0 && Date.now() - heard.current.lastAt >= TURN_SILENCE_MS) finishConfirm();
    }, TICK_MS);
  }

  function finishConfirm() {
    const text = heard.current.text.trim();
    stopAll();
    if (text === "") {
      // PM-53 (3.3 O2 unclear state): a blank turn speaks `owner.unclear` and listens again.
      void sayUnclearInConfirm();
      return;
    }
    if (matchCommand(text, ["yes"]) === "yes") void save();
    else void correct(text);
  }

  async function correct(correction: string) {
    const my = stopAll();
    setVs("thinking");
    setStatus(t("owner.thinking", lang));
    let res: ExtractResponse;
    try {
      res = await postJson<ExtractResponse>(
        "/api/owner/extract",
        { transcript: transcript.current, lang, previousDraft: draftRef.current, correction },
        FLOW1_CLIENT_TIMEOUT_MS,
      );
    } catch {
      if (my === token.current) fail(() => void correct(correction));
      return;
    }
    if (my !== token.current) return;
    setPhase("confirm");
    if (res.unclear || res.changes.length === 0) {
      await sayUnclearInConfirm();
      return;
    }
    draftRef.current = res.draft;
    setDraft(res.draft);
    await readBack(res.readBack);
  }

  // 4.13 steps 5 and 6: "Haan" or `owner.yes` saves the situation (D-20), then step 7.
  async function save() {
    setPhase("personasThinking");
    const my = stopAll();
    setVs("thinking");
    setStatus(t("owner.personasThinking", lang, {}, wording));
    try {
      const res = await postJson<{ situation: Situation }>("/api/situations", { draft: draftRef.current });
      if (my !== token.current) return;
      situationId.current = res.situation.id;
    } catch {
      if (my === token.current) fail(save);
      return;
    }
    void generatePersonas();
  }

  async function generatePersonas() {
    setPhase("personasThinking");
    const my = stopAll();
    setVs("thinking");
    setStatus(t("owner.personasThinking", lang, {}, wording));
    let res: { personas: PersonaDraft[] };
    try {
      res = await postJson<{ personas: PersonaDraft[] }>("/api/owner/personas", { draft: draftRef.current }, FLOW1_CLIENT_TIMEOUT_MS);
    } catch {
      if (my === token.current) fail(generatePersonas);
      return;
    }
    if (my !== token.current) return;
    personasRef.current = res.personas;
    setPersonas(res.personas);
    setPhase("personas");
    if (await say(spoken("owner.personasPrompt", lang, wording), "speaking", t("owner.personasPrompt", lang, {}, wording))) listenPersonas();
  }

  function listenPersonas() {
    setStatus(t("owner.personasPrompt", lang, {}, wording));
    startListening("personas");
  }

  // 4.13 step 7: PATCH with the kept personas, then `owner.saved`.
  async function keep(kept: PersonaDraft[]) {
    if (phaseRef.current !== "personas" && phaseRef.current !== "error") return;
    setPhase("personas");
    const my = stopAll();
    setVs("thinking");
    try {
      await patchJson(`/api/situations/${encodeURIComponent(situationId.current ?? "")}`, { personas: kept });
    } catch {
      if (my === token.current) fail(() => void keep(kept));
      return;
    }
    if (my !== token.current) return;
    setPhase("saved");
    if (await say(spoken("owner.saved", lang), "speaking", t("owner.saved", lang))) setVs("idle");
  }

  // D-21: `owner.error` with `common.retry`, which repeats the failed request.
  function fail(retry: () => void) {
    stopAll();
    retryFn.current = retry;
    setPhase("error");
    setVs("error");
    setStatus(t("owner.error", lang));
  }

  // N3 and N4 retry: re-check and resume listening where the screen was.
  async function resumeAfterNotice(mode: Listen) {
    const n = await voiceCheck(() => void resumeAfterNotice(mode));
    setNotice(n);
    if (n) return;
    if (mode === "describe") listenDescribe();
    else if (mode === "confirm") listenConfirm();
    else if (mode === "personas") listenPersonas();
    else void begin();
  }

  async function begin() {
    const n = await voiceCheck(() => void resumeAfterNotice(null));
    setNotice(n);
    if (n) {
      setVs("error");
      return;
    }
    setPhase("describe");
    if (await say(spoken("owner.prompt", lang), "speaking", t("owner.prompt", lang))) listenDescribe();
  }

  useEffect(() => {
    const off = onNoHindiVoice(() => setNoHindiPhase(phaseRef.current)); // PM-13
    if (!started.current) {
      started.current = true;
      void begin();
    }
    return () => {
      off();
    };
  }, []);

  // Stop everything when the page is left.
  useEffect(
    () => () => {
      token.current++;
      stopTicker();
      cancelSpeech();
      rec.current?.stop();
    },
    [],
  );

  const back = () => {
    stopAll(); // PM-4; any request still running is ignored (PM-3)
    router.push(withBiz("/owner"));
  };

  // PM-15: `owner.speakAgain` cancels the speech and opens the mic at once; disabled while listening.
  const speakingInConfirm = phase === "confirm" && (vs === "speaking" || vs === "unclear");
  const onSpeakAgain = () => {
    if (speakingInConfirm) listenConfirm();
  };

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface" data-voice-state={vs}>
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <Link
        href="/owner"
        onClick={(e) => {
          e.preventDefault();
          back();
        }}
        className="flex min-h-12 items-center self-start text-body text-primary"
      >
        {t("common.back", lang)}
      </Link>
      {noHindiPhase !== null && noHindiPhase === phase ? <Banner>{t("voice.noHindi", lang)}</Banner> : null}
      <MicIndicator on={micOn} lang={lang} />
      {status ? <p className="serif text-heading font-semibold">{status}</p> : null}
      {vs === "listening" ? <Waveform active /> : null}

      {phase === "describe" && vs === "listening" ? (
        <>
          <div className="min-h-24 border-y border-rule py-4 text-body" aria-live="polite">
            {caption}
          </div>
          <BigButton large label={t("owner.done", lang)} onClick={() => void finishDescribe()} />
        </>
      ) : null}

      {phase === "confirm" && draft ? (
        <>
          <OwnerChecklist draft={draft} lang={lang} />
          <BigButton large label={t("owner.yes", lang)} onClick={() => void save()} disabled={vs === "thinking"} />
          <BigButton secondary label={t("owner.speakAgain", lang)} onClick={onSpeakAgain} disabled={!speakingInConfirm} />
        </>
      ) : null}

      {phase === "personas" ? (
        <OwnerPersonaPicker personas={personas} lang={lang} disabled={vs === "thinking"} onKeep={(kept) => void keep(kept)} />
      ) : null}

      {phase === "saved" ? <BigButton label={t("owner.backHome", lang)} onClick={back} /> : null}

      {phase === "error" ? <BigButton label={t("common.retry", lang)} onClick={() => retryFn.current()} /> : null}

      {notice ? <FullScreenNotice notice={notice} lang={lang} onBack={back} /> : null}
    </main>
  );
}
