import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { modeBadgeLines, type ClientConfig } from "../src/components/ModeBadge";
import { COPY, t, type CopyEntry } from "../src/lib/copy";

// AC-11 (copy part): lib/copy.ts keeps the round-1 spec 3.5 copy table in every language (spec OQ-43).
function specCopy() {
  const lines = readFileSync(path.join(__dirname, "..", "spec-round1.md"), "utf8").split("\n");
  const start = lines.findIndex((l) => l.startsWith("### 3.5 UI copy"));
  const table = new Map<string, CopyEntry>();
  const deva = new Map<string, string>();
  let mode = 0;
  for (const l of lines.slice(start)) {
    if (l.startsWith("Seed briefing")) break;
    if (l.startsWith("| Key | Hinglish")) mode = 1;
    else if (l.startsWith("| Key | hinglishDeva")) mode = 2;
    else if (l.startsWith("| ") && !l.startsWith("|---")) {
      const cells = l.slice(2, -2).split(" | ");
      if (mode === 1) {
        const [key, hinglish, hi, en] = cells;
        table.set(key.replace(" (spoken)", ""), { hinglish, hi, en });
      } else if (mode === 2) deva.set(cells[0], cells[1]);
    }
  }
  for (const [key, value] of deva) table.get(key)!.hinglishDeva = value;
  return table;
}

describe("copy table", () => {
  const spec = specCopy();
  // Amendments to spec 3.5 decided in spec-clarifications.md section 15 (15.6): the English text of
  // call.pttButton is "Tap to talk", and there is one new key, call.pttStop. spec.md itself is read-only.
  const pttButton = spec.get("call.pttButton") as Record<string, unknown>;
  spec.set("call.pttButton", { ...pttButton, en: "Tap to talk" } as never);
  spec.set("call.pttStop", {
    hi: "रोकने के लिए दबाइए",
    hinglish: "Rokne ke liye dabaiye",
    en: "Tap to stop",
  } as never);
  // Amendment decided in spec-clarifications.md section 17 (PM-89): one new key, owner.keepSelected.
  spec.set("owner.keepSelected", {
    hinglish: "Chune hue rakho",
    hi: "चुने हुए रखो",
    en: "Keep selected",
  } as never);

  // Round-1 keys that Round 2 changes (spec OQ-43). Each entry cites the section that changes it.
  const changedInRound2 = [
    "result.passRule", // pass mark 60: spec 5.1, design.md R2-2
    "voice.noHindi", // spec OQ-57
  ];

  it("words voice.noHindi as information (spec OQ-57)", () => {
    expect(COPY["voice.noHindi"].en).toBe("This phone has no Hindi voice, so an English voice speaks instead.");
  });

  it("has every round-1 spec 3.5 key (new Round 2 keys are allowed)", () => {
    expect(spec.size).toBeGreaterThan(100);
    expect(Object.keys(COPY)).toEqual(expect.arrayContaining([...spec.keys()]));
  });

  it("matches every round-1 spec 3.5 string, including hinglishDeva, except the Round 2 changes", () => {
    for (const [key, entry] of spec) {
      if (changedInRound2.includes(key)) continue;
      expect(COPY[key as keyof typeof COPY], key).toEqual(entry);
    }
  });

  it("result.passRule says 60 (spec 5.1, design.md R2-2)", () => {
    expect(COPY["result.passRule"]).toEqual({ hinglish: "Pass ke liye 60", hi: "पास के लिए 60", en: "60 needed to pass" });
  });

  it("fills {var} slots", () => {
    expect(t("persona.speaks", "en", { language: "English" })).toBe("Speaks: English");
    expect(t("owner.personaCount", "hinglish", { n: 3 })).toBe("3 guest");
    expect(t("app.name", "hi")).toBe("अभ्यास");
  });
});

// AC-9: the demo badge text.
describe("mode badge", () => {
  const base: ClientConfig = {
    mode: "demo",
    stt: { provider: "browser", active: false },
    tts: { provider: "browser", active: false },
    llm: { provider: "none", active: false },
    features: { ownerFlow: false, llmGuest: false, llmScoring: false, premiumStt: false, premiumTts: false },
  };

  it("shows the demo badge in demo mode", () => {
    expect(modeBadgeLines(base)).toEqual(["Demo mode: browser voice"]);
  });

  it("shows keyed mode with the providers", () => {
    const keyed: ClientConfig = { ...base, mode: "keyed", llm: { provider: "openai", active: true } };
    expect(modeBadgeLines(keyed)).toEqual(["Keyed mode", "LLM: openai, STT: browser, TTS: browser"]);
  });
});
