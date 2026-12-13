"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { InstallAppLink } from "@/components/InstallAppLink";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { BackArrow } from "@/components/NavLink";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { TYPE_LABELS } from "@/lib/businessTypes";
import { callApi, type Me } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { BusinessType } from "@/lib/types";
import { loadRecorderFallback, missingVoiceSupport, type Missing } from "@/lib/voice/support";

type DemoBusiness = { id: string; name: string; city: string; type: BusinessType; customTypeName: string | null };
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; businesses: DemoBusiness[] };

// A1 Start (design.md R2-1, DD-1; spec 5.2, OQ-58). A signed-in person is sent home. Main view and demo view (`/?demo=1`).
function Start() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [missing, setMissing] = useState<Missing[]>([]);
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [deleted, setDeleted] = useState(false);
  const [demoView, setDemoView] = useState(false);

  // Checked after mount so the server render and the first client render match.
  useEffect(() => {
    setMissing(missingVoiceSupport());
    void loadRecorderFallback().then(() => setMissing(missingVoiceSupport())); // OQ-67
  }, []);
  // O6 sends `/?deleted=1` after the business was deleted.
  useEffect(() => setDeleted(new URLSearchParams(window.location.search).get("deleted") === "1"), []);
  // Spec OQ-58: `/?demo=1` is the demo view (business list); `/` is the main view. Read from the URL on every navigation.
  const search = useSearchParams();
  useEffect(() => setDemoView(search.get("demo") === "1"), [search]);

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
    // OQ-66: a cold start can take many seconds, so a longer wait and one automatic retry before the error shows.
    void (async () => {
      let r = await callApi<{ businesses: DemoBusiness[] }>("GET", "/api/demo-businesses", undefined, 25000);
      if (!r.ok || !r.data) r = await callApi<{ businesses: DemoBusiness[] }>("GET", "/api/demo-businesses", undefined, 25000);
      setLoad(r.ok && r.data ? { status: "ok", businesses: r.data.businesses } : { status: "error" });
    })();
  }, []);
  useEffect(fetchDemos, [fetchDemos]);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface">
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <div className="flex justify-end">
        <LanguageSwitch value={lang} />
      </div>
      {missing.length > 0 ? <Banner>{t("unsupported.banner", lang)}</Banner> : null}
      {deleted ? <Banner>{t("settings.deleted", lang)}</Banner> : null}
      {demoView ? (
        <>
          <button type="button" onClick={() => router.push("/")} className="flex min-h-12 items-center gap-1 self-start text-body text-primary">
            <BackArrow />
            {t("common.back", lang)}
          </button>
          <h1 className="serif text-title">{t("start.demoTitle", lang)}</h1>
          <p className="text-body text-ink-2">{t("start.demoSub", lang)}</p>
          {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
          {load.status === "error" ? (
            <>
              <p className="text-body text-danger">{t("error.load", lang)}</p>
              <BigButton label={t("common.retry", lang)} onClick={fetchDemos} />
            </>
          ) : null}
          {load.status === "ok" ? <div className="rule-list">{load.businesses.map((b) => (
                <BigButton
                  row
                  key={b.id}
                  label={`${b.name}, ${b.city}`}
                  subtitle={b.type === "custom" && b.customTypeName ? b.customTypeName : TYPE_LABELS[b.type][lang]}
                  onClick={() => router.push(`/demo?biz=${encodeURIComponent(b.id)}`)}
                />
              ))}</div> : null}
          {cfg.config?.auth?.trial ? (
            // Spec OQ-57, OQ-58: the trial account sits below the demo list; it opens Log in in the trial phase.
            <BigButton secondary label={t("trial.button", lang)} onClick={() => router.push("/login?trial=1")} />
          ) : null}
        </>
      ) : (
        <>
          <h1 className="mt-4 serif text-display">{t("app.name", lang)}</h1>
          <p className="text-heading text-ink-2">{t("app.tagline", lang)}</p>
          <p className="text-body text-ink-2" data-testid="more-languages">{t("start.moreLangs", lang)}</p>
          <div className="rule-list mt-4">
            <BigButton row label={t("start.demoTitle", lang)} subtitle={t("start.demoSub", lang)} onClick={() => router.push("/?demo=1")} />
            <BigButton row label={t("start.login", lang)} subtitle={t("start.loginSub", lang)} onClick={() => router.push("/login")} />
            <BigButton row label={t("start.signup", lang)} subtitle={t("start.signupSub", lang)} onClick={() => router.push("/signup")} />
          </div>
          <InstallAppLink />
        </>
      )}
    </main>
  );
}

export default function StartPage() {
  return (
    <Suspense fallback={null}>
      <Start />
    </Suspense>
  );
}
