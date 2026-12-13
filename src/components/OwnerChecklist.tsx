import { t } from "@/lib/copy";
import type { Draft, Lang } from "@/lib/types";

// O2 checklist (spec 3.3 O2, design 1.2): three titled lists, facts, actions (at most 6) and banned phrases.
export function OwnerChecklist({ draft, lang }: { draft: Draft; lang: Lang }) {
  const sections: { title: string; items: string[] }[] = [
    { title: t("owner.facts", lang), items: draft.facts.map((f) => f[lang]) },
    { title: t("owner.actions", lang), items: draft.actions.map((a) => a.label[lang]) },
    { title: t("owner.banned", lang), items: draft.banned.map((b) => (lang === "hi" ? b.phrase.deva : b.phrase.roman)) },
  ];
  return (
    <div className="flex flex-col gap-3">
      {sections.map((s) => (
        <section key={s.title} className="flex flex-col gap-1">
          <h2 className="text-heading font-semibold">{s.title}</h2>
          <ul className="rule-list text-body">
            {s.items.map((item, i) => (
              <li key={i} className="border-b border-rule py-2">{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
