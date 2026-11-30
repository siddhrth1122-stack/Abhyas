import { describe, expect, it } from "vitest";
import { keptPersonas } from "../src/lib/personaSubset";
import type { PersonaDraft } from "../src/lib/types";

// AC-A6 and AC-A4 (spec-clarifications.md 17.1, PM-87.7): keptPersonas for all 7 non-empty subsets and the empty set.
type Difficulty = "easy" | "medium" | "hard";

const persona = (difficulty: Difficulty): PersonaDraft =>
  ({
    name: `Guest ${difficulty}`,
    description: { hi: difficulty, hinglish: difficulty, hinglishDeva: difficulty, en: difficulty },
    difficulty,
    language: "hinglish",
    englishOnly: false,
    gender: "male",
    opening: { roman: "Namaste", deva: "नमस्ते" },
  }) as PersonaDraft;

// Generated order is not assumed: the result must still be easy, medium, hard.
const personas = [persona("hard"), persona("easy"), persona("medium")];

const subsets: Difficulty[][] = [
  ["easy"],
  ["medium"],
  ["hard"],
  ["easy", "medium"],
  ["easy", "hard"],
  ["medium", "hard"],
  ["easy", "medium", "hard"],
];

describe("keptPersonas", () => {
  for (const subset of subsets) {
    it(`keeps exactly {${subset.join(", ")}} in the order easy, medium, hard`, () => {
      const kept = keptPersonas(personas, new Set(subset));
      expect(kept.map((p) => p.difficulty)).toEqual(subset);
      expect(kept.map((p) => p.name)).toEqual(subset.map((d) => `Guest ${d}`));
    });
  }

  it("returns [] for the empty set", () => {
    expect(keptPersonas(personas, new Set())).toEqual([]);
  });

  it("keeps at most one persona per difficulty", () => {
    const kept = keptPersonas([...personas, persona("easy")], new Set<Difficulty>(["easy", "medium", "hard"]));
    expect(kept.map((p) => p.difficulty)).toEqual(["easy", "medium", "hard"]);
  });
});
