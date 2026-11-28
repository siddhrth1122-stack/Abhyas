"use client";

import { LANG_NAMES, LANGS, setLang } from "@/lib/lang";
import type { Lang } from "@/lib/types";

// Three-segment UI language control (design 1.2); sets `abhyaas.lang` (D-5).
export function LanguageSwitch({ value }: { value: Lang }) {
  return (
    <div role="group" className="inline-flex overflow-hidden rounded-lg border border-slate-900">
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={lang === value}
          onClick={() => setLang(lang)}
          className={`min-h-12 px-3 text-base ${
            lang === value ? "bg-slate-900 text-white" : "bg-white text-slate-900"
          }`}
        >
          {LANG_NAMES[lang]}
        </button>
      ))}
    </div>
  );
}
