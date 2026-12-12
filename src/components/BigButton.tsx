import type { ReactNode } from "react";

// Primary button (spec OQ-58, design 1.2): teal-700, white text, full width, at least 48 px high. `large`: the one main action of a screen.
// `checked` draws the check outline used for the current choice (design 1.2). `secondary`: white with a teal-700 border (spec OQ-57, OQ-58).
export function BigButton({
  label,
  subtitle,
  onClick,
  disabled = false,
  checked = false,
  badge,
  secondary = false,
  large = false,
}: {
  label: string;
  subtitle?: string;
  onClick?: () => void;
  disabled?: boolean;
  checked?: boolean;
  badge?: ReactNode;
  secondary?: boolean;
  large?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={checked || undefined}
      className={`flex w-full items-center gap-3 rounded-2xl border-2 px-4 text-left shadow-sm ${
        large ? "min-h-16 py-4 text-xl" : "min-h-12 py-3 text-base"
      } ${
        secondary ? "border-teal-700 bg-white text-teal-800" : `bg-teal-700 text-white ${checked ? "border-teal-900" : "border-transparent"}`
      } ${disabled ? "cursor-not-allowed opacity-50" : secondary ? "hover:bg-teal-50" : "hover:bg-teal-800"}`}
    >
      <span className="flex flex-1 flex-col">
        <span className="font-semibold">{label}</span>
        {subtitle ? <span className={`text-base ${secondary ? "text-slate-600" : "text-teal-50"}`}>{subtitle}</span> : null}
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
