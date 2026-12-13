"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { CallHeader } from "@/components/CallHeader";
import { type CaptionItem, CaptionList } from "@/components/CaptionList";
import { CoachPanel } from "@/components/CoachPanel";
import { FullScreenNotice, type Notice } from "@/components/FullScreenNotice";
import { MicIndicator } from "@/components/MicIndicator";
import { type ClientConfig, ModeBadge } from "@/components/ModeBadge";
import { BackArrow, NavLink } from "@/components/NavLink";
import { PausedOverlay } from "@/components/PausedOverlay";
import { PushToTalkButton } from "@/components/PushToTalkButton";
import { Scorecard, ShareButton, lineOf } from "@/components/Scorecard";
import { Waveform } from "@/components/Waveform";
import { type CallState, callMsAt, canUndo } from "@/lib/call/callMachine";
import { type EndedCall, useCall } from "@/lib/call/useCall";
import { saveAttempt, withBiz } from "@/lib/client/api";
import { buildUrl, callApi } from "@/lib/client/authApi";
import { addressFor } from "@/lib/address";
import { startErrorKey } from "@/lib/client/startOutcome";
import { useBusiness } from "@/lib/client/business";
import { resolveStaff, staffHome, staffUrl, type StaffRef } from "@/lib/client/staffContext";
import { logEvent } from "@/lib/client/log";
import type { Wording } from "@/lib/businessTypes";
import { t } from "@/lib/copy";
import { type Command, matchCommand } from "@/lib/detection/commands";
import { buildFeedback } from "@/lib/feedback/build";
import { isLang } from "@/lib/lang";
import { countedTurns, scoreAttempt } from "@/lib/scoring/score";
import type { CustomerLang, Difficulty, Lang, Line, Persona, Result, Situation, Usage } from "@/lib/types";
import { usageBlockedText } from "@/lib/usageText";
import { checkMicPermission, createRecognizer, type Recognizer, type RecognizerLang } from "@/lib/voice/recognizer";
import { missingVoiceSupport, isSecure, setRecorderFallback } from "@/lib/voice/support";
import { cancel as cancelSpeech, customerSpeechCode, onNoHindiVoice, setPremiumTts, speak, unlockAudio, type SpeechLang, type SynthRole } from "@/lib/voice/synth";

// /practice: S5 briefing, S6 call and S7 result as phases of one client page (spec 3.2, 3.3, design S5 to S7).
// Practice state is in the URL query: staff, lang, situation, persona (D-39).

const ORDER: Difficulty[] = ["easy", "medium", "hard"];
const HEADPHONES_KEY = "abhyaas.headphones";
const COMMAND_WINDOW_MS = 30000; // D-40
const ENDED_MS = 1500; // 4.4

type Phase = "briefing" | "call" | "result";
type VoiceState = "idle" | "listening" | "thinking" | "speaking" | "error";
type Load =
  | { status: "loading" }
  | { status: "invalid" } // PM-9
  | { status: "error" } // PM-7
  | { status: "ok"; situation: Situation; persona: Persona; config: ClientConfig; staff: StaffRef };

// POST /api/calls/start (S5 Start, design.md R2-3, AC-36): `blocked` is the 409 `minutes_used_up` answer.
type StartOutcome = { status: "ok" } | { status: "blocked"; usage: Usage } | { status: "failed"; message: ReturnType<typeof startErrorKey> };

// D-4: briefing and scorecard listen in hi-IN for Hindi and Hinglish, en-IN for English.
const uiRecLang = (lang: Lang): RecognizerLang => (lang === "en" ? "en-IN" : "hi-IN");
// WP-O (spec 5.9, AC-50): fixed English label and option names of the S5 customer language select.
const CUSTOMER_LANG_LABEL = "Customer language";
const CUSTOMER_LANG_OPTIONS: { value: "" | CustomerLang; label: string }[] = [
  { value: "", label: "Default" },
  { value: "ta", label: "Tamil (தமிழ்)" },
  { value: "te", label: "Telugu (తెలుగు)" },
  { value: "mr", label: "Marathi (मराठी)" },
  { value: "bn", label: "Bengali (বাংলা)" },
  { value: "kn", label: "Kannada (ಕನ್ನಡ)" },
  { value: "pa", label: "Punjabi (ਪੰਜਾਬੀ)" },
  { value: "gu", label: "Gujarati (ગુજરાતી)" },
  { value: "ml", label: "Malayalam (മലയാളം)" },
  { value: "od", label: "Odia (ଓଡ଼ିଆ)" },
];
const isCustomerLang = (v: string): v is CustomerLang => v === "ta" || v === "te" || v === "mr" || v === "bn" || v === "kn" || v === "pa" || v === "gu" || v === "ml" || v === "od";

// 4.2: app and coach voices use the language of the UI or feedback.
const uiVoiceLang = (lang: Lang): SpeechLang => (lang === "en" ? "en-IN" : "hi-IN");

function readHeadphones(): boolean {
  try {
    return window.localStorage.getItem(HEADPHONES_KEY) === "true";
  } catch {
    return false;
  }
}

function writeHeadphones(on: boolean) {
  try {
    window.localStorage.setItem(HEADPHONES_KEY, on ? "true" : "false");
  } catch {
    // Storage blocked: the toggle still applies to this page view.
  }
}

// Design 1.3: support, secure context, mic permission, in this order.
async function voiceCheck(onMicRetry: () => void): Promise<Notice | null> {
  const missing = missingVoiceSupport();
  if (missing.length > 0) return { kind: "unsupported", missing };
  if (!isSecure()) return { kind: "insecure" };
  if ((await checkMicPermission()) === "denied") return { kind: "mic", onRetry: onMicRetry };
  return null;
}

const sortPersonas = (ps: Persona[]) => [...ps].sort((a, b) => ORDER.indexOf(a.difficulty) - ORDER.indexOf(b.difficulty));

// S5 and S7 voice: speak a line with the recogniser off (D-17), then listen for commands for 30 s (D-40).
function useCommandVoice(recLang: RecognizerLang, allowed: Command[], onCommand: (c: Command) => void, onError: (kind: "mic" | "network" | "generic") => void) {
  const [vs, setVs] = useState<VoiceState>("idle");
  const [micOn, setMicOn] = useState(false);
  const rec = useRef<Recognizer | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const token = useRef(0);
  const handlers = useRef({ onCommand, onError, allowed });
  handlers.current = { onCommand, onError, allowed };

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const getRec = () => {
    if (!rec.current) {
      rec.current = createRecognizer({
        onResult: (r) => {
          const c = matchCommand(r.text, handlers.current.allowed);
          if (c) handlers.current.onCommand(c);
        },
        onRunning: (running) => setMicOn(running),
        onError: (e) => {
          if (e.kind === "ignore") return;
          token.current++;
          clear();
          setVs("error");
          handlers.current.onError(e.kind);
        },
      });
    }
    return rec.current;
  };

  const stopAll = useCallback(() => {
    token.current++;
    clear();
    cancelSpeech();
    rec.current?.stop();
  }, []);

  const listen = useCallback(() => {
    const my = ++token.current;
    clear();
    setVs("listening");
    getRec().start(recLang);
    timer.current = setTimeout(() => {
      if (my !== token.current) return;
      rec.current?.stop();
      setVs("idle");
    }, COMMAND_WINDOW_MS);
  }, [recLang]);

  const say = useCallback(
    (line: Line, role: SynthRole, lang: SpeechLang, customerLang?: CustomerLang | null) => {
      const my = ++token.current;
      clear();
      rec.current?.stop();
      setVs("speaking");
      void speak(line, role, lang, { customerLang }).then(() => {
        if (my !== token.current) return;
        setVs("idle"); // spec-clarifications.md 15.4 PM-84: the mic stays closed after app or coach speech
      });
    },
    [listen],
  );

  useEffect(() => stopAll, [stopAll]);

  return { vs, setVs, micOn, say, listen, stopAll };
}

function PracticeInner({ restart, customerLang, setCustomerLang }: { restart: () => void; customerLang: CustomerLang | null; setCustomerLang: (c: CustomerLang | null) => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const staffId = params.get("staff");
  const langParam = params.get("lang");
  const situationId = params.get("situation");
  const personaId = params.get("persona");
  const lang: Lang = isLang(langParam) ? langParam : "hinglish";
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const biz = useBusiness(); // WP-W
  const [phase, setPhase] = useState<Phase>("briefing");
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const [ended, setEnded] = useState<EndedCall | null>(null);
  const [noHindiOn, setNoHindiOn] = useState<Phase | null>(null);

  const fetchAll = useCallback(() => {
    if (!isLang(langParam) || !situationId || !personaId) {
      setLoad({ status: "invalid" });
      return;
    }
    setLoad({ status: "loading" });
    const get = <T,>(url: string) => fetch(withBiz(url)).then((res) => (res.ok ? (res.json() as Promise<T>) : Promise.reject(res.status)));
    Promise.all([
      resolveStaff(staffId),
      get<{ situation: Situation }>(`/api/situations/${encodeURIComponent(situationId)}`),
      get<ClientConfig>("/api/config"),
    ])
      .then(([who, situBody, config]) => {
        if (who.status === "redirect") {
          router.replace(who.to);
          return;
        }
        const persona = situBody.situation.personas.find((p) => p.id === personaId);
        if (who.status !== "ok" || !persona) {
          setLoad({ status: who.status === "error" ? "error" : "invalid" });
          return;
        }
        setPremiumTts(config.features.premiumTts ? (config.tts.provider as "sarvam" | "elevenlabs") : null); // T16
        setRecorderFallback(config.features.premiumStt); // OQ-67
        setLoad({ status: "ok", situation: situBody.situation, persona, config, staff: who.staff });
      })
      .catch((e) => setLoad({ status: e === 404 ? "invalid" : "error" }));
  }, [staffId, langParam, situationId, personaId, router]);

  useEffect(fetchAll, [fetchAll]);

  // PM-13: voice.noHindi shows on the screen where the first fallback speech happens.
  useEffect(() => onNoHindiVoice(() => setNoHindiOn(phaseRef.current)), []);

  const s4Url = staffUrl("/staff/situations", staffId, { lang });
  const practiceUrl = (pid: string) => staffUrl("/practice", staffId, { lang, situation: situationId, persona: pid });

  // S5 Start: the server refuses a new call at 100% of the month's minutes (AD-R2-10, AC-36).
  const startCall = async (staff: StaffRef, situation: Situation, persona: Persona): Promise<StartOutcome> => {
    const r = await callApi<{ usage?: Usage }>("POST", "/api/calls/start", { staffId: staff.id, situationId: situation.id, personaId: persona.id });
    if (r.ok) return { status: "ok" };
    if (r.code === "minutes_used_up" && r.data?.usage) return { status: "blocked", usage: r.data.usage };
    if (r.status === 401) router.replace("/login?ended=1");
    else if (r.code === "consent_required") router.replace(buildUrl("/consent", { staff: staffId }));
    else if (r.status === 403 && staff.context === "staffMode") router.replace("/staff-mode");
    // Spec OQ-55: a 429 rate_limited here is the per-IP demo cap.
    return { status: "failed", message: startErrorKey(r.code, load.status === "ok" && load.config.auth?.trial === true) };
  };

  const header = (
    <header className="flex items-start justify-between gap-4">
      <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
      <ModeBadge config={load.status === "ok" ? load.config : null} />
    </header>
  );

  if (load.status !== "ok" || biz.status !== "ok") {
    const failed = load.status !== "ok" ? load.status : biz.status; // WP-W: the business type must be known before any wording shows
    return (
      <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface" data-voice-state="idle">
        {header}
        <NavLink href={buildUrl("/staff/situations", { staff: staffId, lang })} back>{t("common.back", lang)}</NavLink>
        {failed === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
        {failed === "invalid" || failed === "error" ? (
          <FullScreenNotice
            notice={{ kind: "error", message: "error.load", onRetry: failed === "invalid" ? () => window.location.reload() : fetchAll }}
            lang={lang}
            onBack={() => router.push(s4Url)}
          />
        ) : null}
      </main>
    );
  }

  const { situation, persona, config, staff } = load;
  const noHindiBanner = (p: Phase) => (noHindiOn === p ? <Banner>{t("voice.noHindi", lang)}</Banner> : null);

  if (phase === "briefing") {
    return (
      <Briefing
        header={header}
        lang={lang}
        wording={biz.wording}
        situation={situation}
        persona={persona}
        customerLanguages={config.features.customerLanguages === true}
        customerLang={customerLang}
        onCustomerLang={setCustomerLang}
        banner={noHindiBanner("briefing")}
        onBack={() => router.push(s4Url)}
        onStart={async () => {
          const out = await startCall(staff, situation, persona);
          if (out.status === "ok") setPhase("call");
          return out;
        }}
      />
    );
  }
  if (phase === "call") {
    return (
      <CallScreen
        header={header}
        lang={lang}
        wording={biz.wording}
        situation={situation}
        persona={persona}
        llmGuest={config.features.llmGuest}
        premiumStt={config.features.premiumStt}
        customerLang={config.features.customerLanguages === true ? customerLang : null}
        onSwitchLang={() => setCustomerLang(null)} // OQ-73: the worker does not know the customer's language
        noHindi={noHindiOn === "call"}
        onLeave={() => router.push(s4Url)}
        onEnded={(call) => {
          setEnded(call);
          setPhase("result");
        }}
      />
    );
  }
  const nextPersona = () => {
    const ps = sortPersonas(situation.personas);
    return ps[(ps.findIndex((p) => p.id === persona.id) + 1) % ps.length];
  };
  return (
    <ResultScreen
      header={header}
      lang={lang}
      wording={biz.wording}
      staffId={staff.id}
      staffName={staff.name}
      home={staffHome(staff)}
      situation={situation}
      persona={persona}
      mode={config.mode}
      call={ended!}
      customerLang={config.features.customerLanguages === true ? customerLang : null}
      banner={noHindiBanner("result")}
      onBack={() => router.push(s4Url)}
      onRetry={restart}
      onNext={() => {
        const next = nextPersona();
        if (next.id === persona.id) restart();
        else router.push(practiceUrl(next.id));
      }}
    />
  );
}

type ScreenProps = { header: React.ReactNode; lang: Lang; situation: Situation; persona: Persona; wording: Wording };

// S5 Briefing.
function Briefing({ header, lang, wording, situation, persona, customerLanguages, customerLang, onCustomerLang, banner, onBack, onStart }: ScreenProps & { customerLanguages: boolean; customerLang: CustomerLang | null; onCustomerLang: (c: CustomerLang | null) => void; banner: React.ReactNode; onBack: () => void; onStart: () => Promise<StartOutcome> }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [headphones, setHeadphones] = useState(false);
  const [ready, setReady] = useState(false); // voice checks passed and the briefing has started
  const [blocked, setBlocked] = useState<Usage | null>(null); // 409 minutes_used_up: Start stays off until the screen is left
  const started = useRef(false);
  const go = () => {
    if (started.current) return;
    started.current = true;
    voice.stopAll();
    unlockAudio(); // iPhone: audio may only start from a tap, so unlock it here, after the recogniser is off (spec OQ-62)
    void onStart().then((out) => {
      if (out.status === "ok") return;
      voice.setVs("idle"); // stay on S5, state idle (design.md R2-3)
      if (out.status === "blocked") setBlocked(out.usage);
      else {
        started.current = false; // a failed request can be tried again
        setNotice({ kind: "error", message: out.message, onRetry: () => setNotice(null) });
      }
    });
  };
  const voice = useCommandVoice(uiRecLang(lang), ["start"], go, (kind) =>
    setNotice(kind === "mic" ? { kind: "mic", onRetry: retry } : { kind: "error", message: kind === "network" ? "error.network" : "error.generic", onRetry: retry }),
  );
  const briefingLine = lineOf(situation.briefing, lang);

  async function begin() {
    const n = await voiceCheck(retry);
    setNotice(n);
    if (n) {
      voice.setVs("error");
      return;
    }
    setReady(true);
    voice.say(briefingLine, "app", uiVoiceLang(lang));
  }
  // N3 and N4 retry: re-check and resume the screen (listening again).
  async function retry() {
    const n = await voiceCheck(retry);
    setNotice(n);
    if (!n) {
      setReady(true);
      voice.setVs("idle"); // PM-84
    }
  }

  useEffect(() => {
    setHeadphones(readHeadphones());
    void begin();
  }, []);

  const status = !ready ? null : voice.vs === "speaking" ? "briefing.speaking" : voice.vs === "listening" ? "briefing.listening" : voice.vs === "idle" ? "briefing.micOff" : null;
  const back = () => {
    voice.stopAll(); // PM-4
    onBack();
  };

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface" data-voice-state={voice.vs}>
      {header}
      <button type="button" onClick={back} className="flex min-h-12 items-center gap-1 self-start text-body text-primary">
        <BackArrow />
        {t("common.back", lang)}
      </button>
      {blocked ? <Banner>{usageBlockedText(blocked, lang)}</Banner> : null}
      {banner}
      <h1 className="serif text-title">{t("briefing.title", lang)}</h1>
      <p className="text-body font-semibold" data-testid="briefing-guest">
        {t("briefing.guest", lang, { name: persona.name, difficulty: t(`difficulty.${persona.difficulty}`, lang) }, wording)}
      </p>
      <p className="text-body" data-testid="briefing-text">{situation.briefing[lang]}</p>
      {customerLanguages ? (
        <label className="flex flex-col gap-1 text-body">
          {CUSTOMER_LANG_LABEL}
          <select
            className="min-h-12 rounded-md border border-ink-3 bg-surface px-3 py-2 text-body"
            data-testid="customer-language"
            value={customerLang ?? ""}
            onChange={(e) => onCustomerLang(isCustomerLang(e.target.value) ? e.target.value : null)}
          >
            {CUSTOMER_LANG_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <span className="text-ink-2">{t("custlang.hint", lang)}</span>
        </label>
      ) : null}
      <label className="flex min-h-12 items-start gap-3 text-body">
        <input
          type="checkbox"
          className="mt-1 h-6 w-6"
          checked={headphones}
          data-testid="headphones"
          onChange={(e) => {
            setHeadphones(e.target.checked);
            writeHeadphones(e.target.checked);
          }}
        />
        <span className="flex flex-col">
          <span>{t("briefing.headphones", lang)}</span>
          <span className="text-ink-2">{t("briefing.headphonesHint", lang, {}, wording)}</span>
        </span>
      </label>
      <div className="flex items-start gap-4 border-t-2 border-rule-dark pt-3">
        <MicIndicator on={voice.micOn} lang={lang} />
        <Waveform active={voice.vs === "speaking"} tone="guest" bars={8} />
        {status ? <span className="text-body" data-testid="status">{t(status, lang)}</span> : null}
      </div>
      <BigButton label={t("briefing.start", lang)} onClick={go} disabled={blocked !== null} />
      {ready && voice.vs === "idle" ? (
        <button type="button" onClick={voice.listen} className="min-h-12 self-start rounded-full border-2 border-primary bg-transparent px-6 text-body text-primary hover:bg-primary-tint">
          {t("common.micOn", lang)}
        </button>
      ) : null}
      {notice ? <FullScreenNotice notice={notice} lang={lang} onBack={back} /> : null}
    </main>
  );
}

const STATUS: Partial<Record<CallState["name"], "call.speaking" | "call.listening" | "call.thinking" | "call.unclear">> = {
  speaking: "call.speaking",
  listening: "call.listening",
  thinking: "call.thinking",
  unclear: "call.unclear",
};

// S6 Call. A retry after a fatal error starts a new call (machine `error` has no exit, 4.3).
function CallScreen(props: ScreenProps & { llmGuest: boolean; premiumStt: boolean; customerLang: CustomerLang | null; onSwitchLang: () => void; noHindi: boolean; onEnded: (call: EndedCall) => void; onLeave: () => void }) {
  const [run, setRun] = useState(0);
  return <CallRun key={run} {...props} onRestart={() => setRun((n) => n + 1)} />;
}

function CallRun({ header, lang, wording, situation, persona, llmGuest, premiumStt, customerLang, onSwitchLang, noHindi, onEnded, onLeave, onRestart }: ScreenProps & { llmGuest: boolean; premiumStt: boolean; customerLang: CustomerLang | null; onSwitchLang: () => void; noHindi: boolean; onEnded: (call: EndedCall) => void; onLeave: () => void; onRestart: () => void }) {
  const headphones = useMemo(() => readHeadphones(), []);
  const callId = useMemo(() => `call_${Math.random().toString(36).slice(2, 10)}`, []);
  const [notice, setNotice] = useState<Notice | null>(null);
  const endedRef = useRef<EndedCall | null>(null);
  const { state, now, send } = useCall({
    callId,
    persona,
    situation,
    headphones,
    recLang: lang === "en" || persona.englishOnly ? "en-IN" : "hi-IN", // D-4
    lang,
    llmGuest,
    premiumStt,
    customerLang,
    onEnded: (call) => {
      endedRef.current = call;
      setTimeout(() => onEnded(call), ENDED_MS); // 4.4: ended banner before the result screen
    },
  });

  const retry = useCallback(async () => {
    const n = await voiceCheck(() => void retry());
    setNotice(n);
    if (!n) onRestart();
  }, [onRestart]);

  useEffect(() => {
    void (async () => {
      const n = await voiceCheck(() => void retry());
      setNotice(n);
      if (!n) send({ type: "CALL_START" });
    })();
  }, []);

  const isEnded = state.name === "ended";
  const end = () => {
    if (isEnded) return;
    send({ type: "TAP_END" }); // End and Peeche (PM-1)
    if (state.name === "idle" || state.name === "error") onLeave(); // PM-60: nothing saved, back to S4
  };

  const items: CaptionItem[] = [];
  const undo = canUndo(state);
  let lastStaff = -1;
  state.turns.forEach((turn, i) => turn.speaker === "staff" && (lastStaff = i));
  state.turns.forEach((turn, i) => {
    if (turn.speaker === "guest") {
      const speakingThis = state.name === "speaking" && state.speakingLine?.turnId === turn.id;
      items.push({
        key: turn.id,
        speaker: "guest",
        label: persona.name,
        text: turn.text,
        translation: turn.textEn,
        speaking: speakingThis,
        onTap: () => send({ type: "TAP_GUEST_BUBBLE" }),
      });
    } else if (turn.text.trim() !== "") {
      // PM-11: an empty-transcript turn has no bubble.
      items.push({
        key: turn.id,
        speaker: "staff",
        label: t("call.you", lang),
        text: turn.text,
        undoLabel: undo && i === lastStaff && !isEnded ? t("call.undo", lang) : undefined,
        onUndo: () => send({ type: "TAP_UNDO" }),
      });
    }
  });
  if (state.currentTurn.firstResultAt !== null && state.currentTurn.text !== "") {
    items.push({ key: "interim", speaker: "staff", label: t("call.you", lang), text: state.currentTurn.text, interim: true });
  }

  const errNotice: Notice | null =
    state.name === "error"
      ? state.error === "mic"
        ? { kind: "mic", onRetry: () => void retry() }
        : { kind: "error", message: state.error === "network" ? "error.network" : "error.generic", onRetry: () => void retry() }
      : null;
  const shown = notice ?? errNotice;
  const statusKey = STATUS[state.name];
  const voiceState = notice && state.name === "idle" ? "error" : state.name;

  return (
    <div className="call-surface min-h-screen">
    <main className="mx-auto flex min-h-screen max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8" data-voice-state={voiceState}>
      {header}
      <button type="button" onClick={end} disabled={isEnded} className="flex min-h-12 items-center gap-1 self-start text-body text-primary disabled:opacity-50">
        <BackArrow />
        {t("common.back", lang)}
      </button>
      <CallHeader name={persona.name} difficulty={persona.difficulty} callMs={callMsAt(state, now || performance.now())} lang={lang} />
      <div className="flex items-center gap-3" data-testid="turn-strip">
        <Waveform active={state.name === "speaking" || state.pttHeld} tone={state.name === "speaking" ? "guest" : "voice"} />
      </div>
      <div className="flex flex-col gap-2" data-testid="banners">
        {state.bannerUnclear ? <Banner>{t("call.bannerUnclear", lang)}</Banner> : null}
        {noHindi ? <Banner>{t("voice.noHindi", lang)}</Banner> : null}
      </div>
      <div className="flex-1">
        <CaptionList items={items} />
      </div>
      <div className="sticky bottom-0 flex flex-col gap-3 bg-paper py-3">
        <div className="flex items-center gap-4">
          <MicIndicator on={state.recRunning} lang={lang} />
          <span className="text-body" data-testid="status">
            {isEnded && state.endReason ? `${t("ended.title", lang)}. ${t(`ended.${state.endReason}`, lang, {}, wording)}` : statusKey ? t(statusKey, lang, {}, wording) : ""}
          </span>
        </div>
        <span className="text-small text-ink-2">{t("call.endHint", lang)}</span>
        {customerLang && !isEnded ? (
          <button type="button" onClick={onSwitchLang} data-testid="switch-language" className="flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
            {t("call.switchLang", lang)}
          </button>
        ) : null}
        {state.pushToTalk ? (
          <PushToTalkButton
            label={t(state.pttHeld ? "call.pttStop" : "call.pttButton", lang)}
            disabled={state.name !== "listening" || state.micGuard || (!state.pttHeld && state.currentTurn.firstResultAt !== null)}
            recording={state.pttHeld}
            onToggle={() => send({ type: state.pttHeld ? "PTT_UP" : "PTT_DOWN" })}
          />
        ) : null}
        <BigButton secondary label={t("call.end", lang)} onClick={end} disabled={isEnded} />
      </div>
      {state.name === "paused" ? <PausedOverlay lang={lang} onResume={() => send({ type: "TAP_RESUME" })} onEnd={end} /> : null}
      {shown ? <FullScreenNotice notice={shown} lang={lang} onBack={end} /> : null}
    </main>
    </div>
  );
}

// S7 Result.
function ResultScreen({
  header,
  lang,
  wording,
  staffId,
  staffName,
  home,
  situation: rawSituation,
  persona,
  mode,
  call,
  customerLang,
  banner,
  onBack,
  onRetry,
  onNext,
}: ScreenProps & {
  staffId: string;
  staffName: string;
  home: string;
  mode: "demo" | "keyed";
  call: EndedCall;
  customerLang: CustomerLang | null;
  banner: React.ReactNode;
  onBack: () => void;
  onRetry: () => void;
  onNext: () => void;
}) {
  const situation = addressFor(rawSituation, persona.id); // OQ-68: Sir or Madam by the persona's gender
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saved, setSaved] = useState<{ result: Result; text: string; tts: string; failed: boolean; fbLang: CustomerLang | null } | null>(null);
  const leaving = useRef(false);
  const onCommand = (c: Command) => {
    if (leaving.current) return;
    leaving.current = true;
    voice.stopAll();
    if (c === "retry") onRetry();
    else onNext();
  };
  const voice = useCommandVoice(uiRecLang(lang), ["retry", "next"], onCommand, (kind) =>
    setNotice(kind === "mic" ? { kind: "mic", onRetry: retry } : { kind: "error", message: kind === "network" ? "error.network" : "error.generic", onRetry: retry }),
  );
  // WP-O: only the feedback line is spoken in the customer language (`fbLang`); every other coach line uses the UI language.
  const coach = (line: Line, fbLang: CustomerLang | null = null) => voice.say(line, "coach", uiVoiceLang(lang), fbLang); // PM-12

  async function retry() {
    const n = await voiceCheck(retry);
    setNotice(n);
    if (!n) voice.setVs("idle"); // PM-84
  }

  useEffect(() => {
    voice.setVs("thinking");
    const turns = call.state.turns;
    const noCountedTurns = countedTurns(turns).length === 0;
    const input = {
      staffId,
      situationId: situation.id,
      personaId: persona.id,
      lang,
      mode,
      startedAt: call.startedAt,
      endedAt: call.endedAt,
      customerLang,
      durationSec: Math.round(call.state.callMs / 1000),
      endReason: call.state.endReason!,
      pushToTalkUsed: call.state.pushToTalk,
      turns,
    };
    let live = true;
    void (async () => {
      let next: { result: Result; text: string; tts: string; failed: boolean; fbLang: CustomerLang | null };
      try {
        const { attempt, feedbackTts } = await saveAttempt(input);
        const local = buildFeedback(attempt.result, situation, lang, { noCountedTurns, wording });
        // PM-58: LLM-scored Hinglish feedback comes with its Devanagari form for a hi voice.
        const tts = feedbackTts ?? (local.text === attempt.feedback.text ? local.ttsText : attempt.feedback.text);
        const fbLang = isCustomerLang(attempt.feedback.lang) ? attempt.feedback.lang : null;
        next = { result: attempt.result, text: attempt.feedback.text, tts, failed: false, fbLang };
      } catch (err) {
        // D-33: client keyword scoring with the same shared module (PM-32 for template C).
        const result = scoreAttempt(turns, situation, input.endReason === "guest_closed"); // OQ-63
        const fb = buildFeedback(result, situation, lang, { noCountedTurns, wording });
        logEvent("attempt_save_failed", { reason: err instanceof Error ? err.message : "unknown" });
        next = { result, text: fb.text, tts: fb.ttsText, failed: true, fbLang: null };
      }
      if (!live) return;
      setSaved(next);
      const n = await voiceCheck(retry);
      if (!live) return;
      setNotice(n);
      if (n) {
        voice.setVs("error");
        return;
      }
      coach({ roman: next.text, deva: lang === "en" || next.fbLang ? null : next.tts }, next.fbLang);
    })();
    return () => {
      live = false;
    };
  }, []);

  const back = () => {
    voice.stopAll(); // PM-4
    onBack();
  };
  const tap = (c: Command) => onCommand(c);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface" data-voice-state={voice.vs}>
      {header}
      <button type="button" onClick={back} className="flex min-h-12 items-center gap-1 self-start text-body text-primary">
        <BackArrow />
        {t("common.back", lang)}
      </button>
      {saved?.failed ? <Banner>{t("error.save", lang)}</Banner> : null}
      {banner}
      {saved === null ? (
        <p className="text-body" data-testid="scoring">{t("result.scoring", lang)}</p>
      ) : (
        <>
          <CoachPanel text={saved.text} lang={lang} onReplay={() => coach({ roman: saved.text, deva: lang === "en" || saved.fbLang ? null : saved.tts }, saved.fbLang)} />
          <Scorecard result={saved.result} situation={situation} turns={call.state.turns} lang={lang} wording={wording} onReplay={coach} />
        </>
      )}
      <div className="flex items-center gap-4">
        <MicIndicator on={voice.micOn} lang={lang} />
      </div>
      {voice.vs === "listening" ? <span className="text-body text-ink-2">{t("result.voiceHint", lang, {}, wording)}</span> : null}
      {/* Design spec screen 11: Phir se is the primary action when the call did not pass, Agla when it did. */}
      <BigButton secondary={saved?.result.passed === true} label={t("result.retry", lang)} onClick={() => tap("retry")} />
      <BigButton secondary={saved?.result.passed !== true} label={t("result.next", lang, {}, wording)} onClick={() => tap("next")} />
      {saved !== null ? <ShareButton staffName={staffName} situation={situation} persona={persona} result={saved.result} lang={lang} /> : null}
      <Link href={home} onClick={() => voice.stopAll()} className="flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
        {t("result.home", lang)}
      </Link>
      {voice.vs === "idle" ? (
        <button type="button" onClick={voice.listen} className="min-h-12 self-start rounded-full border-2 border-primary bg-transparent px-6 text-body text-primary hover:bg-primary-tint">
          {t("common.micOn", lang)}
        </button>
      ) : null}
      {notice ? <FullScreenNotice notice={notice} lang={lang} onBack={back} /> : null}
    </main>
  );
}

function PracticePage() {
  const params = useSearchParams();
  const [run, setRun] = useState(0);
  // WP-O (design.md R2-7): held here so "Phir se" and "Agla" keep the choice; opening S5 from S4 mounts this page afresh (Default).
  const [customerLang, setCustomerLang] = useState<CustomerLang | null>(null);
  // A new run (retry, or next to another persona) starts again at S5 (D-13, AC-36).
  return <PracticeInner key={`${params.get("persona")}-${run}`} restart={() => setRun((n) => n + 1)} customerLang={customerLang} setCustomerLang={setCustomerLang} />;
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PracticePage />
    </Suspense>
  );
}
