import { useState } from "react";
import { BigButton } from "@/components/BigButton";
import { t } from "@/lib/copy";
import { keptPersonas } from "@/lib/personaSubset";
import type { Lang, PersonaDraft } from "@/lib/types";

// O2 persona picker (spec 3.3 O2, design 1.2 and O2): three cards with name, difficulty label, description and
// opening line, each with a checkbox (all checked at first), then one confirm BigButton: `owner.keepAll` when all
// three are checked, `owner.keepSelected` when one or two are, disabled when none is (spec-clarifications.md PM-87).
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
  const [checked, setChecked] = useState(() => new Set<"easy" | "medium" | "hard">(["easy", "medium", "hard"]));
  const kept = keptPersonas(personas, checked);
  function toggle(d: "easy" | "medium" | "hard") {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      return next;
    });
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="rule-list">
      {personas.map((p) => (
        <div key={p.difficulty} className="flex flex-col gap-1 border-b border-rule py-3 text-body text-ink">
          <label className="flex min-h-12 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              data-testid={`persona-keep-${p.difficulty}`}
              checked={checked.has(p.difficulty)}
              onChange={() => toggle(p.difficulty)}
              className="h-6 w-6 shrink-0 accent-primary"
            />
            <span className="flex-1 font-semibold">{p.name}</span>
            <span>{t(`difficulty.${p.difficulty}`, lang)}</span>
          </label>
          <span>{p.description[lang]}</span>
          <span className="text-small text-ink-2">{p.opening.roman}</span>
        </div>
      ))}
      </div>
      <div data-testid="persona-keep-confirm">
        <BigButton
          label={t(kept.length === 3 ? "owner.keepAll" : "owner.keepSelected", lang)}
          onClick={() => onKeep(kept)}
          disabled={disabled || kept.length === 0}
        />
      </div>
    </div>
  );
}
