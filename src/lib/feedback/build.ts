import type { Wording } from "../businessTypes";
import type { Lang, Result, Situation, Text3 } from "../types";
import {
  failSentence,
  type FeedbackForm,
  fill,
  genericPraise,
  passSentence,
  templateAFor,
  templateBFor,
  templateC,
  attitudeLine,
  attitudeMiss,
  quoteOf,
  unresolvedLine,
  unresolvedMiss,
} from "./templates";

// Feedback selection and composition from spec 4.12.
// `text` is shown on screen. `ttsText` is the Devanagari form for Hinglish (hi voice); for Hindi and
// English it equals `text`. On an en voice the client speaks `text` instead (4.2).

function compose(result: Result, situation: Situation, form: FeedbackForm, noCountedTurns: boolean, wording: Wording): string {
  if (noCountedTurns) return templateC[form];

  const pick = (t: Text3): string => t[form];
  const firstDone = situation.actions.find((a) => result.actions.some((r) => r.actionId === a.id && r.done));
  const praise = firstDone ? pick(firstDone.praise) : genericPraise[form];
  const pass = result.passed ? passSentence[form] : failSentence[form];

  let miss: Text3 | null = null;
  let line: Text3 | null = null;
  if (result.banned.length > 0) {
    const b = situation.banned.find((x) => x.id === result.banned[0].bannedId);
    if (b) {
      miss = b.miss;
      line = b.suggestedLine;
    }
  } else if (result.attitude && result.attitude.length > 0) {
    // OQ-65: a rude, dismissive or off-topic line comes before a missed action; the line is quoted.
    return fill(templateAFor(wording)[form], {
      praise,
      miss: attitudeMiss[form].replace("{quote}", quoteOf(result.attitude[0].line)),
      line: attitudeLine[form],
      score: result.score,
      pass,
    });
  } else {
    const firstMissed = situation.actions.find((a) => !result.actions.some((r) => r.actionId === a.id && r.done));
    if (firstMissed) {
      miss = firstMissed.miss;
      line = firstMissed.suggestedLine;
    }
  }
  // OQ-63: every action done but the guest's problem was not solved.
  if (!miss && result.resolved === false) return fill(templateAFor(wording)[form], { praise, miss: unresolvedMiss[form], line: unresolvedLine[form], score: result.score, pass });

  if (miss && line) {
    return fill(templateAFor(wording)[form], { praise, miss: pick(miss), line: pick(line), score: result.score, pass });
  }
  const labels = situation.actions.map((a) => pick(a.label)).join(", ");
  return fill(templateBFor(wording)[form], { labels, score: result.score });
}

// `opts.noCountedTurns` is true when the attempt has no staff turn with status ok or interrupted (template C).
export function buildFeedback(
  result: Result,
  situation: Situation,
  lang: Lang,
  opts: { noCountedTurns?: boolean; wording?: Wording } = {},
): { text: string; ttsText: string } {
  const noCounted = opts.noCountedTurns === true;
  const wording = opts.wording ?? "hotel"; // WP-W: "customer" for every type except Hotel
  const text = compose(result, situation, lang, noCounted, wording);
  const ttsText = lang === "hinglish" ? compose(result, situation, "hinglishDeva", noCounted, wording) : text;
  return { text, ttsText };
}
