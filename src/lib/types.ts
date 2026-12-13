// Shared types: every shape in spec 2.5, the Flow 1 drafts in 2.9 and the provider interfaces in 2.6.

export type Lang = "hi" | "hinglish" | "en";
export type Difficulty = "easy" | "medium" | "hard";

// A string available in all three UI languages, plus Devanagari for Hinglish TTS
export type Text3 = { hi: string; hinglish: string; hinglishDeva: string; en: string };

export type Line = { roman: string; deva: string | null; en?: string }; // guest line: captions use roman, hi-IN TTS uses deva

export type KeywordSet = { roman: string[]; deva: string[] };

export type Action = {
  id: string;
  label: Text3; // checklist and read-back text
  keywords: KeywordSet;
  suggestedLine: Text3; // "better line"
  praise: Text3; // feedback "done well" phrase
  miss: Text3; // feedback "biggest miss" phrase
};

export type Banned = {
  id: string;
  phrase: { roman: string; deva: string };
  keywords: KeywordSet;
  suggestedLine: Text3;
  miss: Text3;
};

export type Script = {
  opening: Line;
  pushbacks: Line[]; // length = persona.pushbacks
  escalations: [Line, Line];
  insist: Line;
  acceptance: Line; // also the closing line
  unhappyClose: Line;
  silenceNudge: Line;
  unclear: Line;
  interrupt: Line | null; // Hard only
};

export type Persona = {
  id: string;
  name: string; // display name, same in all languages
  description: Text3;
  difficulty: Difficulty;
  language: Lang; // language the guest speaks
  englishOnly: boolean;
  gender: "male" | "female";
  pushbacks: 1 | 2 | 3; // easy 1, medium 2, hard 3
  interruptAfterSec: number | null; // 20 for hard, else null
  voice: { pitch: number; rate: number; prefer: "hi-IN" | "en-GB" | "en-IN" };
  opening: Line;
  script: Script | null; // seed personas only
};

export type Situation = {
  id: string;
  title: Text3;
  facts: Text3[];
  briefing: Text3;
  actions: Action[]; // 1 to 6
  banned: Banned[]; // 0 to 5
  personas: Persona[];
  source: "seed" | "owner";
  createdAt: string; // ISO UTC
};

export type Staff = { id: string; name: string };

export type Turn = {
  id: string; // "t1", "t2", ...
  speaker: "staff" | "guest";
  text: string; // staff: as heard; guest: roman
  textDeva: string | null; // guest only
  textEn?: string; // guest only: English translation of a customer-language line (OQ-71); shown on screen, not stored
  status: "ok" | "unclear" | "interrupted" | "cut";
  // staff: ok | unclear | interrupted ; guest: ok | cut (staff tapped bubble)
  kind:
    | "staff"
    | "opening"
    | "pushback"
    | "escalation"
    | "insist"
    | "acceptance"
    | "unhappy_close"
    | "nudge"
    | "unclear"
    | "fallback"
    | "llm";
  atMs: number; // offset from call start
  durationMs: number;
  confidence: number | null; // staff only, average of final results, null if not reported
  sttSource: "browser" | "wispr" | "sarvam" | "elevenlabs" | "openai" | null;
  replySource: "script" | "llm" | "fallback" | null; // guest only
  ttsSource: "browser" | "sarvam" | "elevenlabs" | null; // guest only
};

export type Result = {
  actions: { actionId: string; done: boolean; turnId: string | null; line: string | null }[];
  banned: { bannedId: string; turnId: string; line: string }[];
  score: number; // 0 to 100, integer
  passed: boolean; // score >= 60 (spec 5.1)
  attitude?: { turnId: string; line: string; reason: string }[]; // OQ-65: rude, dismissive or off-topic lines, 15 off each
  resolved?: boolean | null; // OQ-63: the guest's problem was solved; absent or null when not judged
};

export type Attempt = {
  id: string; // "att_" + random
  staffId: string;
  situationId: string;
  personaId: string;
  lang: Lang;
  mode: "demo" | "keyed";
  startedAt: string;
  endedAt: string;
  durationSec: number; // excludes paused time
  endReason: "guest_closed" | "guest_unhappy" | "staff_command" | "end_button" | "timeout";
  pushToTalkUsed: boolean;
  turns: Turn[];
  result: Result;
  feedback: { text: string; lang: Lang | CustomerLang }; // WP-O: the customer language code when the coach feedback is in it
  scoringSource: "keyword" | "llm";
  customerLang?: CustomerLang | null; // Round 2 (spec 5.9); optional until every route sets it
};

// Flow 1 (spec 2.9)
export type Draft = Omit<Situation, "id" | "personas" | "source" | "createdAt">;
export type PersonaDraft = Omit<Persona, "id" | "script" | "pushbacks" | "interruptAfterSec" | "voice">;

// Provider interfaces (spec 2.6, server only)
export interface SttProvider {
  name: "wispr" | "sarvam" | "elevenlabs" | "openai";
  transcribe(
    input: { audio: Buffer; mime: string; lang: SpeechLang },
    signal: AbortSignal,
  ): Promise<{ text: string; confidence: number | null }>;
}

export type TtsRole = "app" | "coach" | "guest_male" | "guest_female" | "guest_en";
export interface TtsProvider {
  name: "sarvam" | "elevenlabs";
  synthesize(
    input: { text: string; lang: SpeechLang; role: TtsRole },
    signal: AbortSignal,
  ): Promise<{ audio: Buffer; mime: string }>;
}

export interface LlmProvider {
  name: "openai" | "anthropic";
  model: string;
  completeJson(
    input: { system: string; user: string; schemaName: string; schema: object },
    signal: AbortSignal,
  ): Promise<unknown>; // parsed JSON, validated by the caller with zod
}

// Round 2 (architecture R2-2, AD-R2-3). Stored enum values are IRREVERSIBLE (IR2-2).
export type BusinessType = "hotel" | "restaurant" | "retail" | "salon" | "clinic" | "gym" | "custom";
export type RoleKey =
  | "front_desk"
  | "waiter"
  | "counter_staff"
  | "cashier"
  | "floor_stock"
  | "receptionist"
  | "stylist_therapist"
  | "pharmacy_counter"
  | "trainer"
  | "staff";
export type PlanKey = "lite" | "starter" | "growth";
export type CustomerLang = "ta" | "te" | "mr" | "bn" | "kn" | "pa" | "gu" | "ml" | "od"; // spec 5.9, OQ-64
// Speech language codes for STT and TTS adapters (spec 5.9, AS-4)
export type SpeechLang = "hi-IN" | "en-IN" | "ta-IN" | "te-IN" | "mr-IN" | "bn-IN" | "kn-IN" | "pa-IN" | "gu-IN" | "ml-IN" | "od-IN";

export type Business = {
  id: string;
  name: string;
  city: string | null; // demo businesses only
  type: BusinessType;
  customTypeName: string | null; // custom only
  plan: PlanKey | null; // null for demo businesses
  isDemo: boolean;
  isTrial: boolean; // spec OQ-56
  demoOrder: number | null;
  createdAt: string; // ISO UTC
};

export type User = {
  id: string;
  businessId: string;
  role: "owner" | "staff";
  name: string | null; // owner: null
  roleKey: RoleKey | null; // owner: null
  phone: string | null; // 10 digits; null only for demo staff
  email: string | null;
  removedAt: string | null;
  createdAt: string;
};

// architecture R2-8.2
export type Usage = {
  used: number;
  included: number;
  pool: "business" | "demo";
  warn: boolean;
  blocked: boolean;
  nextMonthStart: string; // YYYY-MM-DD
};
