import { BigButton } from "@/components/BigButton";
import { t } from "@/lib/copy";
import type { Lang, PersonaDraft } from "@/lib/types";

// O2 persona picker (spec 3.3 O2, design 1.2 and O2): three cards with name, difficulty label, description and
// opening line, each with `owner.keepOne`, then the BigButton `owner.keepAll`.
export function OwnerPersonaPicker({
  personas,
  lang,
  disabled,
  onKeep,
}: {
  personas: PersonaDraft[];
  lang: Lang;
  disabled: boolean;
  onKeep: (kept: PersonaDraft[]) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {personas.map((p) => (
        <div key={p.difficulty} className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-white px-4 py-3 text-base text-slate-900">
          <span className="flex items-center gap-2">
            <span className="flex-1 font-semibold">{p.name}</span>
            <span>{t(`difficulty.${p.difficulty}`, lang)}</span>
          </span>
          <span>{p.description[lang]}</span>
          <span className="text-slate-600">{p.opening.roman}</span>
          <button
            type="button"
            onClick={() => onKeep([p])}
            disabled={disabled}
            className={`min-h-12 self-start rounded-lg bg-slate-900 px-4 text-base text-white ${
              disabled ? "cursor-not-allowed opacity-50" : "hover:bg-slate-800"
            }`}
          >
            {t("owner.keepOne", lang)}
          </button>
        </div>
      ))}
      <BigButton label={t("owner.keepAll", lang)} onClick={() => onKeep(personas)} disabled={disabled} />
    </div>
  );
}
