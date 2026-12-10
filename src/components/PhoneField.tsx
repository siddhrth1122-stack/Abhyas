"use client";

import { Field } from "@/components/Field";
import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Phone field of A2, A5 and O4 (design.md A2): fixed "+91", 10 digits, numeric keypad.
export function PhoneField({
  id = "phone",
  lang,
  value,
  onChange,
  error,
}: {
  id?: string;
  lang: Lang;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
}) {
  return (
    <Field
      id={id}
      label={t("auth.phone", lang)}
      hint={t("auth.phoneHint", lang)}
      error={error}
      prefix="+91"
      type="tel"
      inputMode="numeric"
      autoComplete="tel-national"
      maxLength={10}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
    />
  );
}
