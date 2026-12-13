import { t } from "@/lib/copy";
import type { Difficulty, Lang } from "@/lib/types";

// Call header (spec 3.3 S6, design spec screen 09): persona name, difficulty label, timer "m:ss / 4:00" (D-18).
export function formatCallTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} / 4:00`;
}

export function CallHeader({ name, difficulty, callMs, lang }: { name: string; difficulty: Difficulty; callMs: number; lang: Lang }) {
  return (
    <div className="flex items-baseline gap-3 border-b border-rule pb-3">
      <span className="serif text-heading font-semibold" data-testid="call-persona">{name}</span>
      <span className="text-small text-ink-2">{t(`difficulty.${difficulty}`, lang)}</span>
      <span className="ml-auto text-small tabular-nums text-ink-2" data-testid="call-timer">{formatCallTime(callMs)}</span>
    </div>
  );
}
