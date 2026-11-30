import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { modeBadgeLines, type ClientConfig } from "../src/components/ModeBadge";
import { COPY, t, type CopyEntry } from "../src/lib/copy";

// AC-11 (copy part): lib/copy.ts equals the spec 3.5 copy table in every language.
function specCopy() {
  const lines = readFileSync(path.join(__dirname, "..", "spec.md"), "utf8").split("\n");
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

  it("has exactly the spec 3.5 keys", () => {
    expect(spec.size).toBeGreaterThan(100);
    expect(Object.keys(COPY).sort()).toEqual([...spec.keys()].sort());
  });

  it("matches every spec 3.5 string, including hinglishDeva", () => {
    for (const [key, entry] of spec) {
      expect(COPY[key as keyof typeof COPY], key).toEqual(entry);
    }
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
