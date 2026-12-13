import "server-only";
import { z } from "zod";
import { buildFeedback } from "../feedback/build";
import { detectRude } from "../detection/rude";
import { attitudeLine, attitudeMiss, failSentence, fill, MAX_FEEDBACK_WORDS, passSentence, quoteOf, templateAFor, templateBFor, templateC } from "../feedback/templates";
import type { Wording } from "../businessTypes";
import { countedTurns, PASS_SCORE, scoreAttempt, scoreFrom } from "../scoring/score";
import type { Attempt, CustomerLang, Lang, LlmProvider, Result, Situation, Turn } from "../types";
import { buildScoringPrompt } from "./prompts/scoring";
import { fallbackReason, logProviderFallback, ProviderError, withTimeout } from "./timeout";

// LLM scoring (spec 5.2, D-33, 4.12 last paragraph) with keyword fallback (4.11).
// Failures are logged as `provider_fallback` kind `llm_scoring`.

export const SCORING_TIMEOUT_MS = 8000;

// AC-33 list: feedback never mentions these.
export const FORBIDDEN_TERMS = ["accent", "pronunciation", "grammar", "fluency", "उच्चारण", "व्याकरण", "लहजा", "lahja"];

const CallScore = z.object({
  guest_resolved: z.boolean().optional(), // OQ-63
  attitude: z.array(z.object({ turn_id: z.string(), evidence: z.string(), reason: z.string() })).optional(), // OQ-65
  actions: z.array(z.object({ id: z.string(), done: z.boolean(), turn_id: z.string().nullable(), evidence: z.string().nullable() })),
  banned: z.array(z.object({ id: z.string(), turn_id: z.string(), evidence: z.string() })),
  feedback: z.object({
    well_done: z.string(),
    biggest_miss: z.string(),
    better_line: z.string(),
    well_done_devanagari: z.string().nullable(),
    biggest_miss_devanagari: z.string().nullable(),
    better_line_devanagari: z.string().nullable(),
  }),
});
type CallScore = z.infer<typeof CallScore>;

// `feedbackTts` (PM-58): the Hinglish Devanagari form of LLM feedback for the coach; null otherwise. Not stored.
// `feedbackLang` (WP-O): the customer language code when the feedback text is in it, else the interface language.
export type ServerScore = { result: Result; feedbackText: string; feedbackLang: Lang | CustomerLang; feedbackTts: string | null; scoringSource: Attempt["scoringSource"] };

function invalid(message: string): never {
  throw new ProviderError("invalid_json", message);
}

function hasEvidence(turn: Turn, evidence: string | null): boolean {
  const e = (evidence ?? "").trim();
  return e !== "" && turn.text.includes(e);
}

// Server checks of 5.2, then the 4.11 formula. Throws ProviderError("invalid_json") if validation fails.
export function toResult(out: CallScore, situation: Situation, counted: Turn[], fallbackResolved: boolean | null = null): Result {
  const byId = new Map(counted.map((t) => [t.id, t]));
  const ids = out.actions.map((a) => a.id);
  const expected = situation.actions.map((a) => a.id);
  if (ids.length !== expected.length || new Set(ids).size !== ids.length || !expected.every((id) => ids.includes(id))) {
    invalid("Every action id must appear exactly once.");
  }

  const actions = situation.actions.map((a) => {
    const item = out.actions.find((x) => x.id === a.id)!;
    if (!item.done || item.turn_id === null) return { actionId: a.id, done: false, turnId: null, line: null };
    const turn = byId.get(item.turn_id);
    if (!turn) invalid("Unknown turn id.");
    if (!hasEvidence(turn, item.evidence)) return { actionId: a.id, done: false, turnId: null, line: null };
    return { actionId: a.id, done: true, turnId: turn.id, line: turn.text };
  });

  const banned: Result["banned"] = [];
  for (const b of out.banned) {
    if (!situation.banned.some((x) => x.id === b.id)) invalid("Unknown banned id.");
    const turn = byId.get(b.turn_id);
    if (!turn) invalid("Unknown turn id.");
    if (!hasEvidence(turn, b.evidence)) continue;
    if (banned.some((x) => x.bannedId === b.id && x.turnId === turn.id)) continue; // merge duplicates
    banned.push({ bannedId: b.id, turnId: turn.id, line: turn.text });
  }

  if (counted.length === 0) return { actions, banned, score: 0, passed: false };
  const resolved = out.guest_resolved ?? fallbackResolved; // OQ-63
  // OQ-65: attitude lines from the LLM (evidence must be in the turn), plus the keyword rude check as a safety net.
  const attitude: NonNullable<Result["attitude"]> = [];
  for (const a of out.attitude ?? []) {
    const turn = byId.get(a.turn_id);
    if (!turn || !hasEvidence(turn, a.evidence) || attitude.some((x) => x.turnId === turn.id)) continue;
    attitude.push({ turnId: turn.id, line: turn.text, reason: a.reason.trim() || "attitude" });
  }
  for (const r of detectRude(counted)) if (!attitude.some((x) => x.turnId === r.turnId)) attitude.push(r);
  const score = scoreFrom(actions.filter((a) => a.done).length, situation.actions.length, banned.length, resolved, attitude.length);
  return { actions, banned, score, passed: score >= PASS_SCORE, ...(attitude.length > 0 ? { attitude } : {}), ...(resolved === null ? {} : { resolved }) };
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function hasForbiddenTerm(text: string): boolean {
  const lower = text.toLowerCase();
  return FORBIDDEN_TERMS.some((term) => lower.includes(term));
}

// 4.12 frames with the `{praise}`, `{miss}`, `{line}` slots from the LLM. Returns null when the LLM text
// cannot be used (an empty slot, over 75 words or a forbidden term): the template feedback is used then.
export function composeLlmFeedback(result: Result, situation: Situation, lang: Lang, fb: CallScore["feedback"], noCountedTurns: boolean, wording: Wording = "hotel"): string | null {
  if (noCountedTurns) return templateC[lang];
  const missExists = result.banned.length > 0 || (result.attitude?.length ?? 0) > 0 || result.actions.some((a) => !a.done) || result.resolved === false;
  let text: string;
  if (missExists) {
    const praise = fb.well_done.trim().replace(/[.!।]+$/, "");
    // OQ-65: a rude, dismissive or off-topic line is named by quoting it, unless a banned phrase is the miss.
    const quoted = result.banned.length === 0 && result.attitude && result.attitude.length > 0;
    const miss = quoted ? attitudeMiss[lang].replace("{quote}", quoteOf(result.attitude![0].line)) : fb.biggest_miss.trim().replace(/[.!।]+$/, "");
    const line = quoted ? attitudeLine[lang] : fb.better_line.trim();
    if (praise === "" || miss === "" || line === "") return null;
    const pass = result.passed ? passSentence[lang] : failSentence[lang];
    text = fill(templateAFor(wording)[lang], { praise, miss, line, score: result.score, pass });
  } else {
    const labels = situation.actions.map((a) => a.label[lang]).join(", ");
    text = fill(templateBFor(wording)[lang], { labels, score: result.score });
  }
  if (wordCount(text) > MAX_FEEDBACK_WORDS || hasForbiddenTerm(text)) return null;
  return text;
}

// WP-O (spec 5.9, architecture R2-8.2): feedback in the customer language. The 4.12 frames exist only in the interface
// languages, so the text is the three LLM slots joined (praise, miss, line), or the praise alone when nothing was
// missed. Null when a needed slot is empty, the text is over the word limit or has a forbidden term (the keyword
// feedback in the interface language is used then, AS-6).
export function composeCustomerLangFeedback(result: Result, fb: CallScore["feedback"], noCountedTurns: boolean): string | null {
  if (noCountedTurns) return null;
  const missExists = result.banned.length > 0 || (result.attitude?.length ?? 0) > 0 || result.actions.some((a) => !a.done) || result.resolved === false;
  const parts = missExists ? [fb.well_done, fb.biggest_miss, fb.better_line] : [fb.well_done];
  const trimmed = parts.map((p) => p.trim());
  if (trimmed.some((p) => p === "")) return null;
  const text = trimmed.join(" ");
  if (wordCount(text) > MAX_FEEDBACK_WORDS || hasForbiddenTerm(text)) return null;
  return text;
}

// PM-58: template A's Hinglish Devanagari frame (4.12) from the `*_devanagari` slots. Null when any slot is
// null or empty, or when the shown text is not the LLM template A text.
export function composeLlmFeedbackDeva(result: Result, fb: CallScore["feedback"], wording: Wording = "hotel"): string | null {
  const praise = (fb.well_done_devanagari ?? "").trim().replace(/[.!।]+$/, "");
  const quoted = result.banned.length === 0 && result.attitude && result.attitude.length > 0; // OQ-65, same as the shown text
  const miss = quoted ? attitudeMiss.hinglishDeva.replace("{quote}", quoteOf(result.attitude![0].line)) : (fb.biggest_miss_devanagari ?? "").trim().replace(/[.!।]+$/, "");
  const line = quoted ? attitudeLine.hinglishDeva : (fb.better_line_devanagari ?? "").trim();
  if (praise === "" || miss === "" || line === "") return null;
  const pass = result.passed ? passSentence.hinglishDeva : failSentence.hinglishDeva;
  const text = fill(templateAFor(wording).hinglishDeva, { praise, miss, line, score: result.score, pass });
  return hasForbiddenTerm(text) ? null : text; // AC-33 also for the spoken form
}

function keywordScore(turns: Turn[], situation: Situation, lang: Lang, wording: Wording, resolved: boolean | null = null): ServerScore {
  const result = scoreAttempt(turns, situation, resolved);
  // G3-Q2, PM-32: template C when there are no counted staff turns.
  const fb = buildFeedback(result, situation, lang, { noCountedTurns: countedTurns(turns).length === 0, wording });
  return { result, feedbackText: fb.text, feedbackLang: lang, feedbackTts: null, scoringSource: "keyword" };
}

// Keyword scoring when `llm` is null (LLM inactive); otherwise LLM scoring with keyword fallback.
export async function scoreOnServer(
  turns: Turn[],
  situation: Situation,
  lang: Lang,
  llm: LlmProvider | null,
  customerLang: CustomerLang | null = null,
  wording: Wording = "hotel", // WP-W: from the business type on the server
  endReason: Attempt["endReason"] | null = null, // OQ-63: "guest_closed" is the keyword stand-in for a solved problem
  guestGender: "male" | "female" | null = null, // OQ-68: the form of address in better_line
): Promise<ServerScore> {
  const endResolved = endReason === null ? null : endReason === "guest_closed";
  if (llm === null) return keywordScore(turns, situation, lang, wording, endResolved);
  const started = Date.now();
  const counted = countedTurns(turns);
  try {
    const prompt = buildScoringPrompt({ situation, lang, counted, customerLang, wording, conversation: turns, guestGender });
    const raw = await withTimeout((signal) => llm.completeJson(prompt, signal), SCORING_TIMEOUT_MS);
    const parsed = CallScore.safeParse(raw);
    if (!parsed.success) invalid("Score does not match the schema.");
    const result = toResult(parsed.data, situation, counted, endResolved);
    const noCounted = counted.length === 0;
    if (customerLang !== null) {
      const customerText = composeCustomerLangFeedback(result, parsed.data.feedback, noCounted);
      if (customerText !== null) return { result, feedbackText: customerText, feedbackLang: customerLang, feedbackTts: null, scoringSource: "llm" };
      const fb = buildFeedback(result, situation, lang, { noCountedTurns: noCounted, wording });
      return { result, feedbackText: fb.text, feedbackLang: lang, feedbackTts: null, scoringSource: "llm" };
    }
    const llmText = composeLlmFeedback(result, situation, lang, parsed.data.feedback, noCounted, wording);
    const text = llmText ?? buildFeedback(result, situation, lang, { noCountedTurns: noCounted, wording }).text;
    const missExists = result.banned.length > 0 || (result.attitude?.length ?? 0) > 0 || result.actions.some((a) => !a.done) || result.resolved === false;
    const feedbackTts =
      lang === "hinglish" && llmText !== null && !noCounted && missExists ? composeLlmFeedbackDeva(result, parsed.data.feedback, wording) : null;
    return { result, feedbackText: text, feedbackLang: lang, feedbackTts, scoringSource: "llm" };
  } catch (err) {
    logProviderFallback("llm_scoring", llm.name, fallbackReason(err), Date.now() - started);
    return keywordScore(turns, situation, lang, wording, endResolved);
  }
}
