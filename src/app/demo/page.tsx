"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { PageShell } from "@/components/PageShell";
import { wordingFor, type Wording } from "@/lib/businessTypes";
import { callApi, pageUrl, type Me } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import { loadRecorderFallback, missingVoiceSupport, type Missing } from "@/lib/voice/support";

type Load = { status: "loading" } | { status: "error" } | { status: "ok"; name: string; city: string | null; wording: Wording };

// D1 Demo business start (design.md R2-1): round-1 S1 for one demo business. An unknown or missing id gives N4.
function DemoStart() {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [missing, setMissing] = useState<Missing[]>([]);
  const [showN1, setShowN1] = useState(false);

  useEffect(() => {
    setMissing(missingVoiceSupport());
    void loadRecorderFallback().then(() => setMissing(missingVoiceSupport())); // OQ-67
  }, []);

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).get("biz")) {
      setLoad({ status: "error" });
      return;
    }
    let live = true;
    void Promise.all([
      callApi<Me>("GET", "/api/me"),
      callApi<{ businesses: { id: string; city: string }[] }>("GET", "/api/demo-businesses"),
    ]).then(([me, list]) => {
      if (!live) return;
      if (!me.ok || !me.data || !me.data.business.isDemo) {
        setLoad({ status: "error" });
        return;
      }
      const city = list.data?.businesses.find((b) => b.id === me.data?.business.id)?.city ?? null;
      setLoad({ status: "ok", name: me.data.business.name, city, wording: wordingFor(me.data.business.type) });
    });
    return () => {
      live = false;
    };
  }, []);

  function onStaff() {
    if (missingVoiceSupport().length > 0) setShowN1(true);
    else router.push(pageUrl("/staff"));
  }

  return (
    <PageShell back={{ href: "/?demo=1" }} languageSwitch>
      {(lang) => (
        <>
          {missing.length > 0 ? <Banner>{t("unsupported.banner", lang)}</Banner> : null}
          <h1 className="serif text-display">{t("app.name", lang)}</h1>
          {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
          {load.status === "ok" ? (
            <>
              <h2 className="text-heading font-semibold" data-testid="demo-heading">
                {load.city ? `${load.name}, ${load.city}` : load.name}
              </h2>
              <p className="text-body text-ink-2">{t("app.tagline", lang, {}, load.wording)}</p>
              <div className="rule-list">
                <BigButton row label={t("start.owner", lang)} subtitle={t("start.ownerSub", lang)} onClick={() => router.push(pageUrl("/owner"))} />
                <BigButton row label={t("start.staff", lang)} subtitle={t("start.staffSub", lang, {}, load.wording)} onClick={onStaff} />
              </div>
            </>
          ) : null}
          {load.status === "error" ? (
            <FullScreenNotice
              notice={{ kind: "error", message: "error.load", onRetry: () => window.location.reload() }}
              lang={lang}
              onBack={() => router.push("/?demo=1")}
            />
          ) : null}
          {showN1 ? (
            <FullScreenNotice notice={{ kind: "unsupported", missing: missingVoiceSupport() }} lang={lang} onBack={() => setShowN1(false)} />
          ) : null}
        </>
      )}
    </PageShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DemoStart />
    </Suspense>
  );
}
