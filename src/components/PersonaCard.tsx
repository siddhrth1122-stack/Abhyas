import { KeyNotSetBadge } from "@/components/KeyNotSetBadge";
import { t } from "@/lib/copy";
import { LANG_NAMES } from "@/lib/lang";
import type { Lang, Persona } from "@/lib/types";

const LEVEL = { easy: 1, medium: 2, hard: 3 } as const;

// Customer row (spec 3.3 S4, design spec screen 06): an initial, the name and a short description, and one to three difficulty
// bars with the word, so difficulty never rests on colour alone. The disabled variant is for owner situations without the LLM.
export function PersonaCard({
  persona,
  lang,
  disabled,
  keyNotSet,
  needsKey,
  onSelect,
}: {
  persona: Omit<Persona, "script">;
  lang: Lang;
  disabled: boolean;
  keyNotSet: boolean; // show KeyNotSetBadge
  needsKey: boolean; // show `situ.needsKey`
  onSelect: () => void;
}) {
  const level = LEVEL[persona.difficulty] ?? 1;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className={`flex min-h-16 w-full items-start gap-4 border-b border-rule py-4 text-left text-body text-ink ${
        disabled ? "cursor-not-allowed opacity-50" : "hover:bg-primary-tint/50"
      }`}
    >
      <span
        aria-hidden="true"
        className="serif flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-tint text-heading font-semibold text-primary"
      >
        {persona.name.replace(/^(Mr|Mrs|Ms|Dr)\.?\s+/i, "").charAt(0)}
      </span>
      <span className="flex flex-1 flex-col gap-1">
        <span className="flex items-center gap-2">
          <span className="flex-1 font-semibold">{persona.name}</span>
          {keyNotSet ? <KeyNotSetBadge /> : null}
        </span>
        <span className="text-small text-ink-2">{persona.description[lang]}</span>
        <span className="text-caption text-ink-3">{t("persona.speaks", lang, { language: LANG_NAMES[persona.language] })}</span>
        <span className="flex items-center gap-2 text-small font-medium text-ink-2">
          <span aria-hidden="true" className="flex gap-1">
            {[1, 2, 3].map((n) => (
              <span key={n} className={`h-2 w-5 rounded-full ${n <= level ? "bg-ink" : "bg-rule"}`} />
            ))}
          </span>
          {t(`difficulty.${persona.difficulty}`, lang)}
        </span>
        {needsKey ? <span className="text-small font-medium text-warn">{t("situ.needsKey", lang)}</span> : null}
      </span>
    </button>
  );
}
