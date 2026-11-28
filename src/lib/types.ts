// Shared types: every shape in spec 2.5, the Flow 1 drafts in 2.9 and the provider interfaces in 2.6.

export type Lang = "hi" | "hinglish" | "en";
export type Difficulty = "easy" | "medium" | "hard";

// A string available in all three UI languages, plus Devanagari for Hinglish TTS
export type Text3 = { hi: string; hinglish: string; hinglishDeva: string; en: string };

export type Line = { roman: string; deva: string | null }; // guest line: captions use roman, hi-IN TTS uses deva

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
  passed: boolean; // score >= 80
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
  feedback: { text: string; lang: Lang };
  scoringSource: "keyword" | "llm";
};

export type Db = {
  version: 1;
  hotel: { id: string; name: string; city: string };
  staff: Staff[];
  situations: Situation[];
  attempts: Attempt[];
};

// Flow 1 (spec 2.9)
export type Draft = Omit<Situation, "id" | "personas" | "source" | "createdAt">;
export type PersonaDraft = Omit<Persona, "id" | "script" | "pushbacks" | "interruptAfterSec" | "voice">;

// Provider interfaces (spec 2.6, server only)
export interface SttProvider {
  name: "wispr" | "sarvam" | "elevenlabs" | "openai";
  transcribe(
    input: { audio: Buffer; mime: string; lang: "hi-IN" | "en-IN" },
    signal: AbortSignal,
  ): Promise<{ text: string; confidence: number | null }>;
}

export type TtsRole = "app" | "coach" | "guest_male" | "guest_female" | "guest_en";
export interface TtsProvider {
  name: "sarvam" | "elevenlabs";
  synthesize(
    input: { text: string; lang: "hi-IN" | "en-IN"; role: TtsRole },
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

export interface Storage {
  name: "file" | "vercel-blob";
  read(): Promise<Db | null>; // null if nothing is stored yet
  write(db: Db): Promise<void>;
}
