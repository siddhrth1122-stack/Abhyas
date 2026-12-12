"use client";

import type { ReactNode } from "react";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { NavLink } from "@/components/NavLink";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { Lang } from "@/lib/types";

// The frame of the step 1 screens: 480 px column, `lg` widths of clarifications 17.2, header with the mode badge,
// optional "Peeche" and optional UI language switch (design.md RA-1, DD-3).
export function PageShell({
  back,
  wide = false,
  languageSwitch = false,
  children,
}: {
  back?: { href: string; keepBiz?: boolean } | { onClick: () => void };
  wide?: boolean;
  languageSwitch?: boolean;
  children: (lang: Lang) => ReactNode;
}) {
  const lang = useLang();
  const cfg = useConfig();
  return (
    <main
      className={`mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:p-8 lg:my-8 lg:rounded-2xl lg:border lg:border-slate-200 lg:bg-white lg:shadow-sm ${
        wide ? "lg:max-w-[1120px]" : "lg:max-w-[720px]"
      }`}
    >
      <header className="flex items-start justify-between gap-4">
        <span className="text-lg font-semibold text-teal-800">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      {back && "href" in back ? <NavLink href={back.href} keepBiz={back.keepBiz ?? false}>{t("common.back", lang)}</NavLink> : null}
      {back && "onClick" in back ? (
        <button type="button" onClick={back.onClick} className="flex min-h-12 items-center self-start text-base text-teal-800 underline">
          {t("common.back", lang)}
        </button>
      ) : null}
      {languageSwitch ? (
        <div className="flex justify-end">
          <LanguageSwitch value={lang} />
        </div>
      ) : null}
      {children(lang)}
    </main>
  );
}
