"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { OwnerNav } from "@/components/OwnerNav";
import { DashboardFilters, type DashboardFilterValues } from "@/components/DashboardFilters";
import { DashboardTable, type DashboardRow } from "@/components/DashboardTable";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { NavLink } from "@/components/NavLink";
import { StaffLastPractice, type DashboardStaff } from "@/components/StaffLastPractice";
import { UsageLine } from "@/components/UsageLine";
import { withBiz } from "@/lib/client/api";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { Text3, Usage } from "@/lib/types";

type Load =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ok"; rows: DashboardRow[] };

const NO_FILTERS: DashboardFilterValues = { staffId: "", situationId: "", from: "", to: "" };

// O3 Dashboard (P2, spec 3.3 O3, design 2.3 and O3, PM-7, Q-3).
export default function DashboardPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [meta, setMeta] = useState<{ staff: DashboardStaff[]; usage: Usage } | null>(null);
  const [filters, setFilters] = useState<DashboardFilterValues>(NO_FILTERS);
  const [situations, setSituations] = useState<{ id: string; title: Text3 }[]>([]);
  const [exportError, setExportError] = useState(false);
  const dateOrderError = filters.from !== "" && filters.to !== "" && filters.from > filters.to;

  const fetchRows = useCallback(() => {
    if (dateOrderError) return; // design.md R2-6: the table is not reloaded
    setLoad({ status: "loading" });
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(filters)) if (v !== "") q.set(k, v);
    const qs = q.toString();
    fetch(withBiz(`/api/dashboard${qs ? `?${qs}` : ""}`))
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ rows: DashboardRow[]; staff: DashboardStaff[]; usage: Usage }>)
          : Promise.reject(new Error("dashboard")),
      )
      .then((body) => {
        setMeta({ staff: body.staff, usage: body.usage });
        setLoad({ status: "ok", rows: body.rows });
      })
      .catch(() => setLoad({ status: "error" }));
  }, [filters, dateOrderError]);

  useEffect(fetchRows, [fetchRows]);

  useEffect(() => {
    fetch(withBiz("/api/situations"))
      .then((res) => (res.ok ? (res.json() as Promise<{ situations: { id: string; title: Text3 }[] }>) : null))
      .then((body) => setSituations(body ? body.situations.map(({ id, title }) => ({ id, title })) : []))
      .catch(() => setSituations([]));
  }, []);

  const exportCsv = () => {
    if (filters.from === "" || filters.to === "") {
      setExportError(true);
      return;
    }
    setExportError(false);
    window.location.assign(withBiz(`/api/export?from=${filters.from}&to=${filters.to}`));
  };

  return (
    <>
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface">
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <NavLink href="/owner" back>{t("common.back", lang)}</NavLink>
      <h1 className="serif text-title">{t("dash.title", lang)}</h1>
      <UsageLine lang={lang} usage={meta ? meta.usage : null} />
      <DashboardFilters
        lang={lang}
        value={filters}
        staff={meta ? meta.staff : []}
        situations={situations}
        dateOrderError={dateOrderError}
        onChange={(next) => {
          setExportError(false);
          setFilters(next);
        }}
      />
      {meta ? <StaffLastPractice staff={meta.staff} lang={lang} /> : null}
      {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
      {load.status === "ok" && load.rows.length === 0 ? (
        <p className="text-body">{t(Object.values(filters).every((v) => v === "") ? "dash.empty" : "dash.noMatch", lang)}</p>
      ) : null}
      {load.status === "ok" && load.rows.length > 0 ? <DashboardTable rows={load.rows} lang={lang} /> : null}
      <BigButton secondary label={t("dash.export", lang)} onClick={exportCsv} />
      {exportError ? (
        <p role="alert" className="text-body text-danger">
          {t("dash.exportNeedsDates", lang)}
        </p>
      ) : null}
      {load.status === "error" ? (
        // PM-5: "Peeche" on N4 does what this screen's "Peeche" does (to O1).
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: fetchRows }}
          lang={lang}
          onBack={() => router.push(withBiz("/owner"))}
        />
      ) : null}
    </main>
    <OwnerNav lang={lang} />
    </>
  );
}
