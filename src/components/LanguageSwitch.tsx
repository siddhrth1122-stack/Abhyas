"use client";

import { LANG_NAMES, LANGS, setLang } from "@/lib/lang";
import type { Lang } from "@/lib/types";

// Three-segment UI language control (design 1.2); sets `abhyaas.lang` (D-5).
export function LanguageSwitch({ value }: { value: Lang }) {
  return (
    <div role="group" className="inline-flex overflow-hidden rounded-full border border-ink-3 bg-surface">
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={lang === value}
          onClick={() => setLang(lang)}
          className={`min-h-12 px-4 text-small font-medium ${
            lang === value ? "bg-primary text-white" : "bg-surface text-ink"
          }`}
        >
          {LANG_NAMES[lang]}
        </button>
      ))}
    </div>
  );
}
