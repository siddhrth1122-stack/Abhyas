import { BigButton } from "@/components/BigButton";
import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Paused overlay (spec 3.3 S6, design S6): `paused.title`, `paused.body`, `paused.resume`, `paused.end`.
export function PausedOverlay({ lang, onResume, onEnd }: { lang: Lang; onResume: () => void; onEnd: () => void }) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-40 flex items-center bg-white/95">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8">
        <h2 className="text-2xl font-semibold">{t("paused.title", lang)}</h2>
        <p className="text-base">{t("paused.body", lang)}</p>
        <BigButton label={t("paused.resume", lang)} onClick={onResume} />
        <BigButton label={t("paused.end", lang)} onClick={onEnd} />
      </div>
    </div>
  );
}
