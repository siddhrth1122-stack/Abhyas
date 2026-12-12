import { KeyNotSetBadge } from "@/components/KeyNotSetBadge";
import { t } from "@/lib/copy";
import { LANG_NAMES } from "@/lib/lang";
import type { Lang, Persona } from "@/lib/types";

// Persona card (spec 3.3 S4, design 1.2). The disabled variant is for owner situations without the LLM.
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
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className={`flex w-full flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-4 text-left text-base text-slate-900 shadow-sm ${
        disabled ? "cursor-not-allowed opacity-50" : "hover:border-teal-700"
      }`}
    >
      <span className="flex items-center gap-2">
        <span className="flex-1 font-semibold">{persona.name}</span>
        {keyNotSet ? <KeyNotSetBadge /> : null}
        <span>{t(`difficulty.${persona.difficulty}`, lang)}</span>
      </span>
      <span>{persona.description[lang]}</span>
      <span className="text-slate-600">{t("persona.speaks", lang, { language: LANG_NAMES[persona.language] })}</span>
      {needsKey ? <span>{t("situ.needsKey", lang)}</span> : null}
    </button>
  );
}
