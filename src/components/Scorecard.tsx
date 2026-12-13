import { BigButton } from "@/components/BigButton";
import { ScoreRow } from "@/components/ScoreRow";
import type { Wording } from "@/lib/businessTypes";
import { t } from "@/lib/copy";
import { attitudeMiss, quoteOf, unresolvedMiss } from "@/lib/feedback/templates";
import { countedTurns } from "@/lib/scoring/score";
import type { Lang, Line, Persona, Result, Situation, Text3, Turn } from "@/lib/types";

// Scorecard (spec 3.3 S7, D-38, D-45, design S7).

// Spoken form of a Text3 in `lang`: Devanagari for Hinglish and Hindi on a hi voice, Roman on en (4.2, 4.12).
export function lineOf(text: Text3, lang: Lang): Line {
  if (lang === "hinglish") return { roman: text.hinglish, deva: text.hinglishDeva };
  if (lang === "hi") return { roman: text.hi, deva: text.hi };
  return { roman: text.en, deva: null };
}

// A staff line as heard, spoken as it is (D-11).
const heard = (text: string): Line => ({ roman: text, deva: null });

// D-45: for each interrupted staff turn, the staff's next counted line after it (null if none).
export function interruptionNotes(turns: Turn[]): { turnId: string; line: string | null }[] {
  const counted = countedTurns(turns);
  return turns
    .map((turn, i) => ({ turn, i }))
    .filter(({ turn }) => turn.speaker === "staff" && turn.status === "interrupted")
    .map(({ turn, i }) => {
      const next = counted.find((c) => turns.indexOf(c) > i);
      return { turnId: turn.id, line: next ? next.text : null };
    });
}

// WhatsApp summary (P2, spec 3.5, AC-49). Templates verbatim from 3.5; they are not copy keys (PM-35).
const SUMMARY: Record<Lang, string> = {
  hinglish: 'Abhyaas report: {staff}, "{situation}", guest {persona} ({difficulty}). Score {score}/100, {passText}. Sabse badi kami: {miss}.',
  hi: 'अभ्यास रिपोर्ट: {staff}, "{situation}", मेहमान {persona} ({difficulty})। स्कोर {score}/100, {passText}। सबसे बड़ी कमी: {miss}।',
  en: 'Abhyaas report: {staff}, "{situation}", guest {persona} ({difficulty}). Score {score}/100, {passText}. Biggest miss: {miss}.',
};
const PASS_TEXT: Record<Lang, { yes: string; no: string }> = {
  hinglish: { yes: "pass", no: "abhi pass nahi" },
  hi: { yes: "पास", no: "अभी पास नहीं" },
  en: { yes: "passed", no: "not passed yet" },
};
const NO_MISS: Record<Lang, string> = { hinglish: "koi nahi", hi: "कोई नहीं", en: "none" };

// `{miss}`: the miss phrase chosen in 4.12 (first banned hit, else first missed action in situation order), else none.
export function shareMiss(result: Result, situation: Situation, lang: Lang): string {
  if (result.banned.length > 0) {
    const b = situation.banned.find((x) => x.id === result.banned[0].bannedId);
    if (b) return b.miss[lang];
  } else if (result.attitude && result.attitude.length > 0) {
    return attitudeMiss[lang].replace("{quote}", quoteOf(result.attitude[0].line)); // OQ-65
  } else {
    const missed = situation.actions.find((a) => !result.actions.some((r) => r.actionId === a.id && r.done));
    if (missed) return missed.miss[lang];
  }
  if (result.resolved === false) return unresolvedMiss[lang === "hinglish" ? "hinglish" : lang];
  return NO_MISS[lang];
}

export type ShareArgs = { staffName: string; situation: Situation; persona: Persona; result: Result; lang: Lang };

export function whatsappSummary({ staffName, situation, persona, result, lang }: ShareArgs): string {
  const slots: Record<string, string> = {
    staff: staffName,
    situation: situation.title[lang],
    persona: persona.name,
    difficulty: t(`difficulty.${persona.difficulty}`, lang),
    score: String(result.score),
    passText: result.passed ? PASS_TEXT[lang].yes : PASS_TEXT[lang].no,
    miss: shareMiss(result, situation, lang),
  };
  return SUMMARY[lang].replace(/\{(\w+)\}/g, (_, k: string) => slots[k]);
}

export function shareUrl(args: ShareArgs): string {
  return `https://wa.me/?text=${encodeURIComponent(whatsappSummary(args))}`;
}

// `result.share` button (design S7 bottom, P2): opens the wa.me link.
export function ShareButton(props: ShareArgs) {
  return <BigButton secondary label={t("result.share", props.lang)} onClick={() => window.open(shareUrl(props), "_blank", "noopener")} />;
}

export function Scorecard({
  result,
  situation,
  turns,
  lang,
  wording = "hotel",
  onReplay,
}: {
  result: Result;
  situation: Situation;
  turns: Turn[];
  lang: Lang;
  wording?: Wording;
  onReplay: (line: Line) => void;
}) {
  const notes = interruptionNotes(turns);
  return (
    <section className="flex flex-col gap-4" data-testid="scorecard">
      <div className="flex flex-col items-start gap-2 border-b border-rule pb-4">
        <span className="serif flex items-baseline gap-2" data-testid="score">
          <span className="text-score font-medium leading-none">{result.score}</span>
          <span className="text-heading text-ink-3">/100</span>
        </span>
        <span
          className={`inline-flex items-center gap-2 rounded-md border-2 px-3 py-1 text-heading font-semibold ${result.passed ? "border-ok text-ok" : "border-danger text-danger"}`}
          data-testid="pass-label"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="3">
            <path d={result.passed ? "M5 12l5 5L19 7" : "M6 6l12 12M18 6L6 18"} />
          </svg>
          {t(result.passed ? "result.pass" : "result.fail", lang)}
        </span>
        <span className="text-small text-ink-2">{t("result.passRule", lang)}</span>
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="serif text-heading font-semibold">{t("result.actionsTitle", lang)}</h2>
        <div className="rule-list lg:grid lg:grid-cols-2 lg:gap-x-8">
        {situation.actions.map((a) => {
          const r = result.actions.find((x) => x.actionId === a.id);
          const done = r?.done === true && r.line !== null;
          return (
            <ScoreRow
              key={a.id}
              tone={done ? "done" : "missed"}
              title={a.label[lang]}
              sub={t(done ? "result.yourLine" : "result.suggested", lang)}
              line={done ? r.line! : a.suggestedLine[lang]}
              replayLabel={t("result.replay", lang)}
              onReplay={() => onReplay(done ? heard(r.line!) : lineOf(a.suggestedLine, lang))}
            />
          );
        })}
        </div>
      </div>

      {result.resolved === undefined || result.resolved === null ? null : (
        <p
          className={`rounded-xl p-4 text-body font-semibold ${result.resolved ? "bg-primary-tint text-primary" : "bg-warn-bg text-warn"}`}
          data-testid="outcome"
        >
          {t(result.resolved ? "result.outcomeYes" : "result.outcomeNo", lang, {}, wording)}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="serif text-heading font-semibold">{t("result.bannedTitle", lang)}</h2>
        {result.banned.length === 0 && (result.attitude?.length ?? 0) === 0 ? <p className="text-body">{t("result.noBanned", lang)}</p> : null}
        <div className="rule-list lg:grid lg:grid-cols-2 lg:gap-x-8">
        {result.banned.map((hit, i) => {
          const b = situation.banned.find((x) => x.id === hit.bannedId);
          return (
            <ScoreRow
              key={`${hit.bannedId}-${hit.turnId}-${i}`}
              tone="banned"
              title={b ? (lang === "hi" ? b.phrase.deva : b.phrase.roman) : hit.bannedId}
              sub={t("result.yourLine", lang)}
              line={hit.line}
              replayLabel={t("result.replay", lang)}
              onReplay={() => onReplay(heard(hit.line))}
              extra={<span className="font-semibold">-15</span>}
            />
          );
        })}
        </div>
      </div>

      {(result.attitude ?? []).length > 0 ? (
        <div className="rule-list lg:grid lg:grid-cols-2 lg:gap-x-8">
          {(result.attitude ?? []).map((hit) => (
            <ScoreRow
              key={`attitude-${hit.turnId}`}
              tone="banned"
              title={t("result.attitudeTitle", lang)}
              sub={t("result.yourLine", lang)}
              line={hit.line}
              replayLabel={t("result.replay", lang)}
              onReplay={() => onReplay(heard(hit.line))}
              extra={<span className="font-semibold">-15</span>}
            />
          ))}
        </div>
      ) : null}

      {notes.map((n) => (
        <div key={n.turnId} className="flex flex-col gap-1 rounded-xl bg-primary-tint p-4 text-body text-ink-2" data-testid="interruption-note">
          <span>{t(n.line !== null ? "result.interrupted" : "result.interruptedNoReply", lang, {}, wording)}</span>
          {n.line !== null ? <span className="text-ink">{n.line}</span> : null}
          <span className="text-small">{t("result.notScored", lang)}</span>
          {n.line !== null ? (
            <button
              type="button"
              onClick={() => onReplay(heard(n.line!))}
              className="min-h-12 self-start text-body font-medium text-primary underline underline-offset-4"
            >
              {t("result.replay", lang)}
            </button>
          ) : null}
        </div>
      ))}
    </section>
  );
}
