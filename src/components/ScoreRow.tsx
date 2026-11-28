import type { ReactNode } from "react";

// One scorecard row (spec 3.3 S7, D-38): inline SVG tick (green-600) or cross (amber-600), title, sub-label
// and line, replay button. `tone` "banned" draws the row in red-600 with "-15".
export function ScoreRow({
  tone,
  title,
  sub,
  line,
  replayLabel,
  onReplay,
  extra,
}: {
  tone: "done" | "missed" | "banned";
  title: string;
  sub: string;
  line: string;
  replayLabel: string;
  onReplay: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1 border-b border-slate-200 py-3 text-base ${tone === "banned" ? "text-red-600" : ""}`} data-testid={`row-${tone}`}>
      <div className="flex items-center gap-2">
        {tone === "done" ? (
          <svg aria-label="done" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-green-600" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M5 12l5 5L19 7" />
          </svg>
        ) : null}
        {tone === "missed" ? (
          <svg aria-label="missed" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-amber-600" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : null}
        <span className="flex-1 font-semibold">{title}</span>
        {extra}
      </div>
      <span className={tone === "banned" ? "" : "text-slate-600"}>{sub}</span>
      <span>{line}</span>
      <button type="button" onClick={onReplay} className="min-h-12 self-start rounded-lg bg-slate-900 px-4 text-base text-white hover:bg-slate-800">
        {replayLabel}
      </button>
    </div>
  );
}
