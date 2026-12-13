import type { ReactNode } from "react";

// Button of the design spec (13 December 2026, section 5 and 7). Default: a filled primary button, fully rounded (Android), at
// least 48 px high. `large`: the one main action of a screen. `secondary`: outlined. `row`: a ruled list row with a chevron
// (no box, no shadow), used inside a `.rule-list`. `checked` marks the current choice: a tick and the primary colour.
export function BigButton({
  label,
  subtitle,
  onClick,
  disabled = false,
  checked = false,
  badge,
  secondary = false,
  large = false,
  row = false,
  initial,
}: {
  label: string;
  subtitle?: string;
  onClick?: () => void;
  disabled?: boolean;
  checked?: boolean;
  badge?: ReactNode;
  secondary?: boolean;
  large?: boolean;
  row?: boolean;
  initial?: string; // row only: a round initial in front of the label (staff names)
}) {
  if (row) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={checked || undefined}
        className={`flex min-h-14 w-full items-center gap-3 border-b border-rule py-3 text-left ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-primary-tint/50"}`}
      >
        {initial ? (
          <span aria-hidden="true" className="serif flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-tint text-heading font-semibold text-primary">
            {initial}
          </span>
        ) : null}
        <span className="flex flex-1 flex-col">
          <span className={`text-body font-semibold ${checked ? "text-primary" : "text-ink"}`}>{label}</span>
          {subtitle ? <span className="text-small text-ink-2">{subtitle}</span> : null}
        </span>
        {badge}
        {checked ? (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-primary" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M5 12l5 5L19 7" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-ink-3" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 6l6 6-6 6" />
          </svg>
        )}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={checked || undefined}
      className={`btn flex w-full items-center justify-center gap-3 rounded-full border-2 px-6 text-center ${
        large ? "min-h-14 py-3 text-heading" : "min-h-12 py-2 text-body"
      } ${
        secondary ? "border-primary bg-transparent text-primary" : "border-primary bg-primary text-white"
      } ${disabled ? "cursor-not-allowed opacity-50" : secondary ? "hover:bg-primary-tint" : "hover:border-primary-dark hover:bg-primary-dark"}`}
    >
      <span className="flex flex-col">
        <span className="font-semibold">{label}</span>
        {subtitle ? <span className={`text-small ${secondary ? "text-ink-2" : "text-white/90"}`}>{subtitle}</span> : null}
      </span>
      {badge}
    </button>
  );
}
