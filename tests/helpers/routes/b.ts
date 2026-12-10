import type { RouteEntry } from "../routes";

// WP-B routes (architecture R2-20, R2-7.6, R2-8.2, R2-8.3; assumptions.md D-6, D-7). Valid samples use the Hotel demo
// business; for a session context the table tests drop `biz` and use business A's matching ids.

const ALL = { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" } as const;
const OWNER_CONTENT = { demo: "yes", owner: "yes", staffMode: "no", staff: "no" } as const;
const DEMO = { biz: "hotel-kesar" };

const attempt = {
  staffId: "staff-ravi",
  situationId: "sit-early-checkin",
  personaId: "p-emma",
  lang: "hinglish",
  mode: "demo",
  startedAt: "2026-12-09T05:00:00.000Z",
  endedAt: "2026-12-09T05:01:00.000Z",
  durationSec: 60,
  endReason: "end_button",
  pushToTalkUsed: false,
  turns: [],
};

const t3 = { hi: "x", hinglish: "x", hinglishDeva: "x", en: "x" };
const kw = { roman: ["sorry"], deva: ["सॉरी"] };
const draft = {
  title: t3,
  facts: [],
  briefing: t3,
  actions: [{ id: "sorry", label: t3, keywords: kw, suggestedLine: t3, praise: t3, miss: t3 }],
  banned: [],
};

const sttForm = { lang: "hi-IN", audio: "<webm blob of 3 bytes>" };

export const routes: RouteEntry[] = [
  { file: "src/app/api/health/route.ts", method: "GET", contexts: "none", valid: {}, invalid: null },
  { file: "src/app/api/demo-businesses/route.ts", method: "GET", contexts: "none", valid: {}, invalid: null },
  { file: "src/app/api/situations/route.ts", method: "GET", contexts: ALL, valid: { query: DEMO }, invalid: null, ids: ["hotel-kesar"] },
  {
    file: "src/app/api/situations/route.ts",
    method: "POST",
    contexts: OWNER_CONTENT,
    valid: { query: DEMO, body: { draft } },
    invalid: { query: DEMO, body: { draft: { ...draft, actions: [] } } },
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/situations/[id]/route.ts",
    method: "GET",
    contexts: ALL,
    valid: { query: DEMO, params: { id: "sit-early-checkin" } },
    invalid: null,
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/situations/[id]/route.ts",
    method: "PATCH",
    contexts: OWNER_CONTENT,
    // sit-0e0e0e0e0e0e: owner situation with no personas, created in hotel-kesar by tests/routeMatrix.test.ts.
    valid: { query: DEMO, params: { id: "sit-0e0e0e0e0e0e" }, body: { personas: ["<one PersonaDraft>"] } },
    invalid: { query: DEMO, params: { id: "sit-0e0e0e0e0e0e" }, body: { personas: [] } },
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/attempts/route.ts",
    method: "POST",
    contexts: { demo: "yes", owner: "no", staffMode: "yes", staff: "own" },
    valid: { query: DEMO, body: attempt },
    invalid: { query: DEMO, body: { ...attempt, lang: "fr" } },
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/attempts/route.ts",
    method: "GET",
    contexts: { demo: "yes", owner: "yes", staffMode: "no", staff: "own" },
    valid: { query: DEMO },
    invalid: null,
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/dashboard/route.ts",
    method: "GET",
    contexts: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" },
    valid: { query: { ...DEMO, from: "2026-12-01", to: "2026-12-31" } },
    invalid: { query: { ...DEMO, from: "1-12-2026" } },
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/guest/reply/route.ts",
    method: "POST",
    contexts: ALL,
    valid: {
      query: DEMO,
      body: { situationId: "sit-early-checkin", personaId: "p-gupta", lang: "hinglish", turns: [], state: { pushbacksDone: 0, escalationsUsed: 0, insistsUsed: 0 } },
    },
    invalid: { query: DEMO, body: { situationId: "sit-early-checkin" } },
    ids: ["hotel-kesar"],
    paid: "ai",
  },
  // Multipart form body: `audio` (webm or ogg Blob) and `lang`.
  { file: "src/app/api/stt/route.ts", method: "POST", contexts: ALL, valid: { query: DEMO, body: sttForm }, invalid: { query: DEMO, body: { lang: "fr-FR" } }, paid: "speech" },
  {
    file: "src/app/api/tts/route.ts",
    method: "POST",
    contexts: ALL,
    valid: { query: DEMO, body: { text: "Namaste", lang: "hi-IN", role: "app" } },
    invalid: { query: DEMO, body: { text: " ", lang: "hi-IN", role: "app" } },
    paid: "speech",
  },
  {
    file: "src/app/api/owner/extract/route.ts",
    method: "POST",
    contexts: OWNER_CONTENT,
    valid: { query: DEMO, body: { transcript: "Sorry bolna", lang: "hinglish", previousDraft: null, correction: null } },
    invalid: { query: DEMO, body: { transcript: "x" } },
    paid: "ai",
  },
  {
    file: "src/app/api/owner/personas/route.ts",
    method: "POST",
    contexts: OWNER_CONTENT,
    valid: { query: DEMO, body: { draft } },
    invalid: { query: DEMO, body: { draft: {} } },
    paid: "ai",
  },
];
