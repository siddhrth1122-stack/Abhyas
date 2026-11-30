"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice, type Notice } from "@/components/FullScreenNotice";
import { KeyNotSetBadge } from "@/components/KeyNotSetBadge";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { Situation } from "@/lib/types";
import { missingVoiceSupport } from "@/lib/voice/support";

type Load = { status: "loading" } | { status: "error" } | { status: "ok"; situations: Situation[] };

// O1 Owner home (spec 3.3, design O1, U-1, PM-16, PM-17, PM-22). P2 dashboard link from T21.
export default function OwnerPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [showKeyNotSet, setShowKeyNotSet] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const fetchSituations = useCallback(() => {
    setLoad({ status: "loading" });
    fetch("/api/situations")
      .then((res) =>
        res.ok ? (res.json() as Promise<{ situations: Situation[] }>) : Promise.reject(new Error("situations")),
      )
      .then((body) => setLoad({ status: "ok", situations: body.situations }))
      .catch(() => setLoad({ status: "error" }));
  }, []);

  useEffect(fetchSituations, [fetchSituations]);

  // `owner.new`: disabled while the config loads (PM-16) and when it failed (U-1).
  const ownerFlow = cfg.status === "ok" ? cfg.config.features.ownerFlow : false;
  const showBadge = cfg.status === "error" || (cfg.status === "ok" && !ownerFlow);

  function onNew() {
    if (!ownerFlow) {
      setShowKeyNotSet(true);
      return;
    }
    const missing = missingVoiceSupport();
    if (missing.length > 0) setNotice({ kind: "unsupported", missing });
    else router.push("/owner/new");
  }

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
      <header className="flex items-start justify-between gap-4 lg:col-span-2">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <Link href="/" className="flex min-h-12 items-center self-start text-base text-slate-900 underline lg:col-span-2">
        {t("common.back", lang)}
      </Link>
      {cfg.status === "error" ? (
        <Banner>
          <span>{t("error.load", lang)}</span>
          <BigButton label={t("common.retry", lang)} onClick={cfg.retry} />
        </Banner>
      ) : null}
      <div className="flex justify-end lg:col-span-2">
        <LanguageSwitch value={lang} />
      </div>
      <h1 className="text-2xl font-semibold lg:col-span-2">{t("owner.title", lang)}</h1>
      <h2 className="text-xl font-semibold lg:col-span-2">{t("owner.situations", lang)}</h2>
      {load.status === "loading" ? <p className="text-base lg:col-start-1">{t("common.loading", lang)}</p> : null}
      {load.status === "ok" ? (
        <ul className="flex flex-col gap-2 lg:col-start-1">
          {load.situations.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 text-base">
              <span>{s.title[lang]}</span>
              <span className="shrink-0 text-slate-600">{t("owner.personaCount", lang, { n: s.personas.length })}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="contents lg:flex lg:flex-col lg:gap-4">
      <BigButton
        label={t("owner.new", lang)}
        onClick={onNew}
        disabled={cfg.status !== "ok"}
        badge={showBadge ? <KeyNotSetBadge /> : null}
      />
      {showKeyNotSet && cfg.status === "ok" && !ownerFlow ? <p className="text-base">{t("owner.keyNotSetBody", lang)}</p> : null}
      <Link href="/owner/dashboard" className="flex min-h-12 items-center self-start text-base text-slate-900 underline">
        {t("owner.dashboard", lang)}
      </Link>
      </div>
      {load.status === "error" ? (
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: fetchSituations }}
          lang={lang}
          onBack={() => router.push("/")}
        />
      ) : null}
      {notice ? (
        // PM-5: "Peeche" on N1 after a tap on `owner.new` closes the overlay.
        <FullScreenNotice notice={notice} lang={lang} onBack={() => setNotice(null)} />
      ) : null}
    </main>
  );
}
