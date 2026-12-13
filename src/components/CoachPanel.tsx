import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Coach panel (spec 3.3 S7, design spec screen 11): `result.coach`, feedback text in the serif coach line on a primary rule,
// `result.replayFeedback`.
export function CoachPanel({ text, lang, onReplay }: { text: string; lang: Lang; onReplay: () => void }) {
  return (
    <section className="flex flex-col gap-3 border-l-4 border-primary pl-4">
      <h2 className="text-caption font-semibold uppercase tracking-wide text-ink-3">{t("result.coach", lang)}</h2>
      <p className="serif text-heading" data-testid="feedback">{text}</p>
      <button type="button" onClick={onReplay} className="min-h-12 self-start text-body font-medium text-primary underline underline-offset-4">
        {t("result.replayFeedback", lang)}
      </button>
    </section>
  );
}
