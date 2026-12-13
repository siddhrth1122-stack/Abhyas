"use client";

import { useEffect } from "react";
import { BigButton } from "@/components/BigButton";
import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Paused overlay (spec 3.3 S6, design spec screen 09: a bottom sheet, the only raised surface): `paused.title`, `paused.body`, `paused.resume`, `paused.end`.
export function PausedOverlay({ lang, onResume, onEnd }: { lang: Lang; onResume: () => void; onEnd: () => void }) {
  // Design spec section 8: the sheet closes with Escape (the same as "Jaari rakhiye").
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onResume();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onResume]);
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-40 flex items-end bg-black/60">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 rounded-t-[20px] bg-surface p-6 shadow-2xl lg:max-w-[720px] lg:p-8">
        <h2 className="serif text-title">{t("paused.title", lang)}</h2>
        <p className="text-body">{t("paused.body", lang)}</p>
        <BigButton label={t("paused.resume", lang)} onClick={onResume} />
        <BigButton secondary label={t("paused.end", lang)} onClick={onEnd} />
      </div>
    </div>
  );
}
