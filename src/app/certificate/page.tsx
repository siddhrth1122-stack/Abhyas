"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { CertificateCanvas } from "@/components/CertificateCanvas";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { NavLink } from "@/components/NavLink";
import { buildUrl, callApi, pageUrl } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { BusinessType, Text3 } from "@/lib/types";

type CertData = {
  earned: boolean;
  done: number;
  total: number;
  staffName: string;
  businessName: string;
  type: BusinessType;
  customTypeName: string | null;
  dateEarned: string | null;
  situations: { id: string; title: Text3 }[];
};
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; data: CertData };

// C1 Certificate (design.md R2-5, spec 5.7, OQ-30, OQ-42, AC-43). Drawn in the viewer's current UI language.
function CertificatePage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const staff = useSearchParams().get("staff");
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const fetchData = useCallback(() => {
    setLoad({ status: "loading" });
    void callApi<CertData>("GET", buildUrl("/api/certificate", { staffId: staff })).then((r) => {
      if (r.status === 401) router.replace("/login?ended=1");
      else setLoad(r.ok && r.data ? { status: "ok", data: r.data } : { status: "error" });
    });
  }, [staff, router]);

  useEffect(fetchData, [fetchData]);

  const onDrawError = useCallback(() => setLoad({ status: "error" }), []);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface">
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <NavLink href={buildUrl("/progress", { staff })} back>{t("common.back", lang)}</NavLink>
      {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
      {load.status === "ok" && !load.data.earned ? (
        <p className="rounded-xl bg-primary-tint px-4 py-3 text-body text-ink">{t("cert.notYet", lang, { done: load.data.done, total: load.data.total })}</p>
      ) : null}
      {load.status === "ok" && load.data.earned && load.data.dateEarned !== null ? (
        <CertificateCanvas data={{ ...load.data, dateEarned: load.data.dateEarned }} lang={lang} onError={onDrawError} />
      ) : null}
      {load.status === "error" ? (
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: fetchData }}
          lang={lang}
          onBack={() => router.push(pageUrl("/progress", { staff }))}
        />
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CertificatePage />
    </Suspense>
  );
}
