import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Coach panel (spec 3.3 S7, design S7): `result.coach`, feedback text, `result.replayFeedback`.
export function CoachPanel({ text, lang, onReplay }: { text: string; lang: Lang; onReplay: () => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-base font-semibold text-slate-600">{t("result.coach", lang)}</h2>
      <p className="text-base" data-testid="feedback">{text}</p>
      <button type="button" onClick={onReplay} className="min-h-12 self-start rounded-2xl bg-teal-700 px-4 text-base text-white hover:bg-teal-800">
        {t("result.replayFeedback", lang)}
      </button>
    </section>
  );
}
