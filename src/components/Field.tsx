"use client";

import type { InputHTMLAttributes } from "react";

// Form field of design.md DD-5: label (16 px, semibold), native input (full width, min 48 px high), optional hint
// (slate-600) and an error line (red-600) under the field.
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
      <label htmlFor={id} className="text-base font-semibold">
        {label}
      </label>
      <div className="flex items-center gap-2">
        {prefix ? <span className="text-base">{prefix}</span> : null}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-h-12 w-full rounded-lg border border-slate-300 px-4 text-base focus:outline-none focus:ring-2 focus:ring-slate-900"
          {...input}
        />
      </div>
      {hint ? <p className="text-base text-slate-600">{hint}</p> : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-base text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}
