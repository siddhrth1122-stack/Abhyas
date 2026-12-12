import { IST_OFFSET_MS } from "./time/ist";
import type { PlanKey, Turn } from "./types";

// Minute metering (spec 5.5, architecture R2-10). Pure and client-safe.

// A call is metered when any turn used Sarvam STT, Sarvam TTS or an LLM reply.
export function isMetered(turns: Turn[]): boolean {
  return turns.some((t) => t.sttSource === "sarvam" || t.ttsSource === "sarvam" || t.replySource === "llm");
}

// ceil(durationSec / 60) for a metered call, else 0.
export function minutesFor(turns: Turn[], durationSec: number): number {
  return isMetered(turns) ? Math.ceil(durationSec / 60) : 0;
}

// The IST month (YYYY-MM) of an instant (AD-R2-9: the server save time).
export function istMonth(at: Date): string {
  return new Date(at.getTime() + IST_OFFSET_MS).toISOString().slice(0, 7);
}

// The first day (YYYY-MM-DD) of the IST month after the one that contains `at`.
export function nextMonthStart(at: Date): string {
  const ist = new Date(at.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
}

const INCLUDED: Record<PlanKey, number> = { lite: 150, starter: 500, growth: 1000 };

export function includedMinutes(plan: PlanKey): number {
  return INCLUDED[plan];
}

// One shared monthly cap for all demo businesses (spec 5.5).
export const DEMO_CAP = 1500; // spec OQ-53 (was 300)

// Integer maths (architecture R2-8.2, AC-35): warn at 80% or more, blocked at 100% or more.
export function usageFlags(used: number, included: number): { warn: boolean; blocked: boolean } {
  return { warn: used * 100 >= included * 80, blocked: used >= included };
}
