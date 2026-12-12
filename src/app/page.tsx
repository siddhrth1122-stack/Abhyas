"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { TYPE_LABELS } from "@/lib/businessTypes";
import { callApi, type Me } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { BusinessType } from "@/lib/types";
import { missingVoiceSupport, type Missing } from "@/lib/voice/support";

type DemoBusiness = { id: string; name: string; city: string; type: BusinessType; customTypeName: string | null };
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; businesses: DemoBusiness[] };

// A1 Start (design.md R2-1, DD-1; spec 5.2). A signed-in person is sent home. No "Peeche".
export default function StartPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [missing, setMissing] = useState<Missing[]>([]);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [deleted, setDeleted] = useState(false);

  // Checked after mount so the server render and the first client render match.
  useEffect(() => setMissing(missingVoiceSupport()), []);
  // O6 sends `/?deleted=1` after the business was deleted.
  useEffect(() => setDeleted(new URLSearchParams(window.location.search).get("deleted") === "1"), []);

  // DD-1: owner on O1, staff on S3 (A7 first when consent is missing), a device in Staff mode on M1. 401 means stay.
  useEffect(() => {
    let live = true;
    void callApi<Me>("GET", "/api/me").then((r) => {
      if (!live || !r.ok || !r.data) return;
      const me = r.data;
      if (me.context === "owner") router.replace("/owner");
      else if (me.context === "staffMode") router.replace("/staff-mode");
      else if (me.context === "staff") router.replace(me.consentRequired ? "/consent" : "/staff/language");
    });
    return () => {
      live = false;
    };
  }, [router]);

  const fetchDemos = useCallback(() => {
    setLoad({ status: "loading" });
    void callApi<{ businesses: DemoBusiness[] }>("GET", "/api/demo-businesses").then((r) =>
      setLoad(r.ok && r.data ? { status: "ok", businesses: r.data.businesses } : { status: "error" }),
    );
  }, []);
  useEffect(fetchDemos, [fetchDemos]);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm">
      <header className="flex items-start justify-between gap-4">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {cfg.config?.auth?.trial ? (
          // Spec OQ-57: the A5 trial button, also on A1; it opens Log in in the trial phase.
          <button
            type="button"
            onClick={() => router.push("/login?trial=1")}
            className="min-h-12 rounded-full border-2 border-slate-900 px-4 text-base font-semibold"
          >
            {t("trial.button", lang)}
          </button>
        ) : null}
        <LanguageSwitch value={lang} />
      </div>
      {missing.length > 0 ? <Banner>{t("unsupported.banner", lang)}</Banner> : null}
      {deleted ? <Banner>{t("settings.deleted", lang)}</Banner> : null}
      <h1 className="text-3xl font-semibold">{t("app.name", lang)}</h1>
      <p className="text-base">{t("app.tagline", lang)}</p>
      <h2 className="text-xl font-semibold">{t("start.demoTitle", lang)}</h2>
      <p className="text-base">{t("start.demoSub", lang)}</p>
      {load.status === "loading" ? <p className="text-base">{t("common.loading", lang)}</p> : null}
      {load.status === "error" ? (
        <>
          <p className="text-base text-red-600">{t("error.load", lang)}</p>
          <BigButton label={t("common.retry", lang)} onClick={fetchDemos} />
        </>
      ) : null}
      {load.status === "ok"
        ? load.businesses.map((b) => (
            <BigButton
              key={b.id}
              label={`${b.name}, ${b.city}`}
              subtitle={b.type === "custom" && b.customTypeName ? b.customTypeName : TYPE_LABELS[b.type][lang]}
              onClick={() => router.push(`/demo?biz=${encodeURIComponent(b.id)}`)}
            />
          ))
        : null}
      <BigButton secondary label={t("start.signup", lang)} subtitle={t("start.signupSub", lang)} onClick={() => router.push("/signup")} />
      <BigButton secondary label={t("start.login", lang)} subtitle={t("start.loginSub", lang)} onClick={() => router.push("/login")} />
    </main>
  );
}
