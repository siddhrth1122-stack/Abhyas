"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice, type Notice } from "@/components/FullScreenNotice";
import { KeyNotSetBadge } from "@/components/KeyNotSetBadge";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { InstallAppLink } from "@/components/InstallAppLink";
import { NavLink } from "@/components/NavLink";
import { UsageLine } from "@/components/UsageLine";
import { TYPE_LABELS, wordingFor } from "@/lib/businessTypes";
import { callApi, pageUrl, useMe } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import { OwnerNav } from "@/components/OwnerNav";
import { useLang } from "@/lib/lang";
import type { Situation } from "@/lib/types";
import { missingVoiceSupport } from "@/lib/voice/support";

type Load = { status: "loading" } | { status: "error" } | { status: "ok"; situations: Situation[] };

// O1 Owner home (design.md R2-1, R2-3; spec 3.3, U-1, PM-16, PM-17, PM-22, DD-3, DD-4). Signed in: no "Peeche". Demo:
// "Peeche" goes to D1, there is no Staff mode, no Staff link and no Settings (spec 5.2).
export default function OwnerPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const me = useMe();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [showKeyNotSet, setShowKeyNotSet] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [staffModeFailed, setStaffModeFailed] = useState(false);

  const fetchSituations = useCallback(() => {
    setLoad({ status: "loading" });
    void callApi<{ situations: Situation[] }>("GET", "/api/situations").then((r) => {
      if (r.status === 401) router.replace("/login?ended=1");
      else setLoad(r.ok && r.data ? { status: "ok", situations: r.data.situations } : { status: "error" });
    });
  }, [router]);

  useEffect(fetchSituations, [fetchSituations]);

  // DD-4: a signed-in screen that gets 401 opens A5; a device in Staff mode or a staff member belongs elsewhere.
  useEffect(() => {
    if (me.status === "denied" && me.httpStatus === 401) router.replace("/login?ended=1");
    if (me.status === "ok" && me.me.context === "staffMode") router.replace("/staff-mode");
    if (me.status === "ok" && me.me.context === "staff") router.replace("/staff/language");
  }, [me, router]);

  const business = me.status === "ok" ? me.me.business : null;
  const demo = business?.isDemo === true;
  const usage = me.status === "ok" ? me.me.usage : null;
  const usagePct = usage && usage.included > 0 ? Math.min(100, Math.round((usage.used / usage.included) * 100)) : null;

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
    else router.push(pageUrl("/owner/new"));
  }

  async function enterStaffMode() {
    setStaffModeFailed(false);
    const r = await callApi("POST", "/api/session/staff-mode");
    if (r.ok) router.push("/staff-mode");
    else setStaffModeFailed(true);
  }

  return (
    <>
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
      <header className="flex items-start justify-between gap-4 lg:col-span-2">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      {demo ? (
        <NavLink href="/demo" back className="lg:col-span-2">
          {t("common.back", lang)}
        </NavLink>
      ) : null}
      {cfg.status === "error" ? (
        <Banner>
          <span>{t("error.load", lang)}</span>
          <BigButton label={t("common.retry", lang)} onClick={cfg.retry} />
        </Banner>
      ) : null}
      {business?.isTrial ? <div className="lg:col-span-2"><Banner>{t("owner.trialBanner", lang)}</Banner></div> : null}
      <div className="flex justify-end lg:col-span-2">
        <LanguageSwitch value={lang} />
      </div>
      {business ? (
        <div className="flex flex-col gap-2 lg:col-span-2">
          <p className="text-caption text-ink-3">{t("owner.title", lang)}</p>
          <h1 className="serif text-title">{business.name}</h1>
          <p className="text-body text-ink-2">
            {business.type === "custom" && business.customTypeName ? business.customTypeName : TYPE_LABELS[business.type][lang]}
          </p>
          {usagePct !== null ? (
            <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-rule">
              <div className={`h-full rounded-full ${usagePct >= 100 ? "bg-danger" : usagePct >= 80 ? "bg-warn" : "bg-primary"}`} style={{ width: `${usagePct}%` }} />
            </div>
          ) : null}
          <UsageLine lang={lang} usage={me.status === "ok" ? me.me.usage : null} />
        </div>
      ) : (
        <h1 className="serif text-title lg:col-span-2">{t("owner.title", lang)}</h1>
      )}
      <h2 className="serif text-heading font-semibold lg:col-span-2">{t("owner.situations", lang)}</h2>
      {load.status === "loading" || (load.status === "ok" && me.status === "loading") ? <p className="text-body lg:col-start-1">{t("common.loading", lang)}</p> : null}
      {load.status === "ok" && me.status === "ok" ? (
        <ul className="rule-list lg:col-start-1">
          {load.situations.map((s) => (
            <li key={s.id} className="flex min-h-14 items-center justify-between gap-3 border-b border-rule py-3 text-body">
              <span>{s.title[lang]}</span>
              <span className="shrink-0 text-ink-2">{t("owner.personaCount", lang, { n: s.personas.length }, wordingFor(me.me.business.type))}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-col gap-4">
        <BigButton
          large
          label={t("owner.new", lang)}
          onClick={onNew}
          disabled={cfg.status !== "ok"}
          badge={showBadge ? <KeyNotSetBadge /> : null}
        />
        {showKeyNotSet && cfg.status === "ok" && !ownerFlow ? <p className="text-body">{t("owner.keyNotSetBody", lang)}</p> : null}
        <div className="rule-list">
          {business && !demo ? (
            <>
              <BigButton row label={t("owner.staffMode", lang)} subtitle={t("owner.staffModeSub", lang)} onClick={() => void enterStaffMode()} />
              {staffModeFailed ? <p role="alert" className="border-b border-rule py-3 text-body text-danger">{t("error.generic", lang)}</p> : null}
              <NavLink href="/owner/staff" row>{t("owner.staffLink", lang)}</NavLink>
            </>
          ) : null}
          <NavLink href="/owner/dashboard" row>{t("owner.dashboard", lang)}</NavLink>
          <NavLink href="/progress" row>{t("progress.title", lang)}</NavLink>
          {business && !demo ? <NavLink href="/owner/settings" row>{t("owner.settings", lang)}</NavLink> : null}
        </div>
        <InstallAppLink />
      </div>
      {load.status === "error" ? (
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: fetchSituations }}
          lang={lang}
          onBack={() => router.push(demo ? pageUrl("/demo") : "/")}
        />
      ) : null}
      {notice ? (
        // PM-5: "Peeche" on N1 after a tap on `owner.new` closes the overlay.
        <FullScreenNotice notice={notice} lang={lang} onBack={() => setNotice(null)} />
      ) : null}
    </main>
    <OwnerNav lang={lang} />
    </>
  );
}
