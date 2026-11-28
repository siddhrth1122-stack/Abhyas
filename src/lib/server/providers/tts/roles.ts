import "server-only";
import type { TtsRole } from "../../../types";

// `role:value` comma lists for SARVAM_TTS_SPEAKERS and ELEVENLABS_VOICE_IDS (spec 2.8).

export const TTS_ROLES: readonly TtsRole[] = ["app", "coach", "guest_male", "guest_female", "guest_en"];

export const SARVAM_DEFAULT_SPEAKERS = "app:anushka,coach:vidya,guest_male:abhilash,guest_female:manisha,guest_en:arya";

// Entries with an unknown role, no ":" or an empty value are skipped.
export function parseRoleMap(value: string): Partial<Record<TtsRole, string>> {
  const out: Partial<Record<TtsRole, string>> = {};
  for (const entry of value.split(",")) {
    const i = entry.indexOf(":");
    if (i < 0) continue;
    const role = entry.slice(0, i).trim() as TtsRole;
    const v = entry.slice(i + 1).trim();
    if (TTS_ROLES.includes(role) && v !== "") out[role] = v;
  }
  return out;
}
