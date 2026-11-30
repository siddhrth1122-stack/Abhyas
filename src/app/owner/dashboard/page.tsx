"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DashboardTable, type DashboardRow } from "@/components/DashboardTable";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";

type Load = { status: "loading" } | { status: "error" } | { status: "ok"; rows: DashboardRow[] };

// O3 Dashboard (P2, spec 3.3 O3, design 2.3 and O3, PM-7, Q-3).
export default function DashboardPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const fetchRows = useCallback(() => {
    setLoad({ status: "loading" });
    fetch("/api/dashboard")
      .then((res) => (res.ok ? (res.json() as Promise<{ rows: DashboardRow[] }>) : Promise.reject(new Error("dashboard"))))
      .then((body) => setLoad({ status: "ok", rows: body.rows }))
      .catch(() => setLoad({ status: "error" }));
  }, []);

  useEffect(fetchRows, [fetchRows]);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm">
      <header className="flex items-start justify-between gap-4">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <Link href="/owner" className="flex min-h-12 items-center self-start text-base text-slate-900 underline">
        {t("common.back", lang)}
      </Link>
      <h1 className="text-2xl font-semibold">{t("dash.title", lang)}</h1>
      {load.status === "loading" ? <p className="text-base">{t("common.loading", lang)}</p> : null}
      {load.status === "ok" && load.rows.length === 0 ? <p className="text-base">{t("dash.empty", lang)}</p> : null}
      {load.status === "ok" && load.rows.length > 0 ? <DashboardTable rows={load.rows} lang={lang} /> : null}
      {load.status === "error" ? (
        // PM-5: "Peeche" on N4 does what this screen's "Peeche" does (to O1).
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: fetchRows }}
          lang={lang}
          onBack={() => router.push("/owner")}
        />
      ) : null}
    </main>
  );
}
