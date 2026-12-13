"use client";

import type { InputHTMLAttributes } from "react";

// Form field (design spec section 5): label (small, semibold), native input (full width, min 48 px high, 6 px radius), optional
// hint (ink-2) and an error line (error colour) under the field.
export function Field({
  id,
  label,
  hint,
  error,
  prefix,
  ...input
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  prefix?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className">) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-small font-semibold text-ink">
        {label}
      </label>
      <div className="flex items-center gap-2">
        {prefix ? <span className="text-body">{prefix}</span> : null}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-h-12 w-full rounded-md border border-ink-3 bg-surface px-4 text-body text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary"
          {...input}
        />
      </div>
      {hint ? <p className="text-small text-ink-2">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-small font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
