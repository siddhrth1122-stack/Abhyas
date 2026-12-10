"use client";

import { Banner } from "@/components/Banner";
import { t } from "@/lib/copy";
import type { Lang, Usage } from "@/lib/types";
import { usageBanner, usageBlockedText, usageLineText } from "@/lib/usageText";

// Usage line with the 80% warning or the 100% block (design.md R2-3, AC-35). Hidden until the usage is known.
export function UsageLine({ lang, usage }: { lang: Lang; usage: Usage | null }) {
  if (!usage) return null;
  const banner = usageBanner(usage);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-base" data-testid="usage-line">
        {usageLineText(usage, lang)}
      </p>
      {banner === "warn" ? <Banner>{t("usage.warn", lang)}</Banner> : null}
      {banner === "blocked" ? <Banner>{usageBlockedText(usage, lang)}</Banner> : null}
    </div>
  );
}
