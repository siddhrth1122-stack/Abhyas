import type { PersonaDraft } from "@/lib/types";

// PM-87.7 (spec-clarifications.md 17.1): the personas whose difficulty is checked, in the order easy, medium, hard,
// with at most one per difficulty.
export function keptPersonas(personas: PersonaDraft[], checked: Set<"easy" | "medium" | "hard">): PersonaDraft[] {
  const kept: PersonaDraft[] = [];
  for (const d of ["easy", "medium", "hard"] as const) {
    const p = personas.find((x) => x.difficulty === d);
    if (p && checked.has(d)) kept.push(p);
  }
  return kept;
}
