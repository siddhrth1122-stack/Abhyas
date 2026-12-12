import type { ReactNode } from "react";

// Primary button (spec 3.1, design 1.2): slate-900, white text, full width, at least 48 px high.
// `checked` draws the check outline used for the current choice (design 1.2). `secondary`: white with a slate-900 border (spec OQ-57).
export function BigButton({
  label,
  subtitle,
  onClick,
  disabled = false,
  checked = false,
  badge,
  secondary = false,
}: {
  label: string;
  subtitle?: string;
  onClick?: () => void;
  disabled?: boolean;
  checked?: boolean;
  badge?: ReactNode;
  secondary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={checked || undefined}
      className={`flex min-h-12 w-full items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-base ${
        secondary ? "border-slate-900 bg-white text-slate-900" : `bg-slate-900 text-white ${checked ? "border-slate-900" : "border-transparent"}`
      } ${disabled ? "cursor-not-allowed opacity-50" : secondary ? "hover:bg-slate-100" : "hover:bg-slate-800"}`}
    >
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{label}</span>
        {subtitle ? <span className={`text-base ${secondary ? "text-slate-600" : "text-slate-200"}`}>{subtitle}</span> : null}
      </span>
      {badge}
      {checked ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M5 12l5 5L19 7" />
        </svg>
      ) : null}
    </button>
  );
}
