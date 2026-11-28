import { t } from "@/lib/copy";
import type { Difficulty, Lang } from "@/lib/types";

// Call header (spec 3.3 S6, design S6): persona name, difficulty label, timer "m:ss / 4:00" (D-18).
export function formatCallTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} / 4:00`;
}

export function CallHeader({ name, difficulty, callMs, lang }: { name: string; difficulty: Difficulty; callMs: number; lang: Lang }) {
  return (
    <div className="flex items-center gap-3 text-base">
      <span className="font-semibold" data-testid="call-persona">{name}</span>
      <span className="text-slate-600">{t(`difficulty.${difficulty}`, lang)}</span>
      <span className="ml-auto tabular-nums" data-testid="call-timer">{formatCallTime(callMs)}</span>
    </div>
  );
}
