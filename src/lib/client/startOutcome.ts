import type { CopyKey } from "../copy";

// Spec OQ-55: the S5 message for a refused POST /api/calls/start other than 409 minutes_used_up. There 429
// rate_limited only comes from the per-IP demo cap (OQ-52).
export function startErrorKey(code: string | null | undefined, trialOn: boolean): Extract<CopyKey, "error.generic" | "practice.demoLimit" | "practice.demoLimitTrial"> {
  if (code === "rate_limited") return trialOn ? "practice.demoLimitTrial" : "practice.demoLimit";
  return "error.generic";
}
