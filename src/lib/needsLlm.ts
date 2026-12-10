// AC-27 (architecture R2-5.2): a situation needs the LLM when none of its personas is scripted.
// `scripted` comes from GET /api/situations (true when the persona's script is non-null).
export function needsLlm(situation: { personas: { scripted: boolean }[] }): boolean {
  return !situation.personas.some((p) => p.scripted);
}
