import { t } from "./copy";
import type { Lang, Usage } from "./types";

// Usage texts of design.md R2-3. Pure and client-safe.

// RA-5: month names with Intl, time zone Asia/Kolkata, locale hi-IN for Hindi and en-IN for Hinglish and English.
export function nextMonthName(nextMonthStart: string, lang: Lang): string {
  const at = new Date(`${nextMonthStart}T12:00:00+05:30`);
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { month: "long", timeZone: "Asia/Kolkata" }).format(at);
}

// `usage.line` (business pool) or `usage.demoLine` (shared demo pool).
export function usageLineText(usage: Usage, lang: Lang): string {
  return t(usage.pool === "demo" ? "usage.demoLine" : "usage.line", lang, { used: usage.used, included: usage.included });
}

export function usageBlockedText(usage: Pick<Usage, "nextMonthStart">, lang: Lang): string {
  return t("usage.blocked", lang, { month: nextMonthName(usage.nextMonthStart, lang) });
}

// Which banner to show under the usage line: blocked replaces warn (design.md R2-3).
export function usageBanner(usage: Usage): "blocked" | "warn" | null {
  if (usage.blocked) return "blocked";
  if (usage.warn) return "warn";
  return null;
}
