import type { ReactNode } from "react";

// One scorecard row (spec 3.3 S7, D-38, design spec screen 11): a ruled row with an inline SVG tick (success) or cross (warning),
// title, sub-label and line, replay link. `tone` "banned" draws the row in the error colour with "-15".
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
    <div className={`flex flex-col gap-1 border-b border-rule py-3 text-body ${tone === "banned" ? "text-danger" : ""}`} data-testid={`row-${tone}`}>
      <div className="flex items-center gap-2">
        {tone === "done" ? (
          <svg aria-label="done" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-ok" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M5 12l5 5L19 7" />
          </svg>
        ) : null}
        {tone === "missed" ? (
          <svg aria-label="missed" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-warn" fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : null}
        <span className="flex-1 font-semibold">{title}</span>
        {extra}
      </div>
      <span className={tone === "banned" ? "" : "text-ink-2"}>{sub}</span>
      <span>{line}</span>
      <button type="button" onClick={onReplay} className="min-h-12 self-start text-small font-medium text-primary underline underline-offset-4">
        {replayLabel}
      </button>
    </div>
  );
}
