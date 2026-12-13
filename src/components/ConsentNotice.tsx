"use client";

import { t, type CopyKey } from "@/lib/copy";
import type { Lang } from "@/lib/types";

const POINTS: CopyKey[] = ["consent.p1", "consent.p2", "consent.p3", "consent.p4", "consent.p5", "consent.p6"];

// Privacy notice p1 to p6 with the version line and the consent checkbox (design.md A2, A7; spec OQ-35).
export function ConsentNotice({
  lang,
  checked,
  onChange,
  heading = "h2",
}: {
  lang: Lang;
  checked: boolean;
  onChange: (checked: boolean) => void;
  heading?: "h1" | "h2";
}) {
  const Heading = heading;
  return (
    <section className="flex flex-col gap-3">
      <Heading className={heading === "h1" ? "serif text-title" : "serif text-heading font-semibold"}>{t("consent.title", lang)}</Heading>
      <ul className="rule-list text-body">
        {POINTS.map((key) => (
          <li key={key} className="border-b border-rule py-3">{t(key, lang)}</li>
        ))}
      </ul>
      <p className="text-small text-ink-2">{t("consent.version", lang)}</p>
      <label className="flex min-h-12 items-start gap-3 text-body">
        <input
          type="checkbox"
          className="mt-1 h-6 w-6 accent-primary"
          checked={checked}
          data-testid="consent-check"
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{t("consent.check", lang)}</span>
      </label>
    </section>
  );
}
