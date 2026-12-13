"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { NavLink } from "@/components/NavLink";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { ROLE_LABELS } from "@/lib/businessTypes";
import { pageUrl } from "@/lib/client/authApi";
import { withBiz } from "@/lib/client/api";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { RoleKey, Staff } from "@/lib/types";

type Load = { status: "loading" } | { status: "error" } | { status: "ok"; staff: (Staff & { roleKey: RoleKey })[] };

// S2 Staff picker (spec 3.3, design S2).
export default function StaffPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const fetchStaff = useCallback(() => {
    setLoad({ status: "loading" });
    fetch(withBiz("/api/staff"))
      .then((res) => (res.ok ? (res.json() as Promise<{ staff: (Staff & { roleKey: RoleKey })[] }>) : Promise.reject(new Error("staff"))))
      .then((body) => setLoad({ status: "ok", staff: body.staff }))
      .catch(() => setLoad({ status: "error" }));
  }, []);

  useEffect(fetchStaff, [fetchStaff]);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface">
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <NavLink href="/demo" back>{t("common.back", lang)}</NavLink>
      <h1 className="serif text-title">{t("staff.title", lang)}</h1>
      <p className="text-body">{t("staff.subtitle", lang)}</p>
      {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
      {load.status === "error" ? (
        <>
          <p className="text-body text-danger">{t("error.load", lang)}</p>
          <BigButton label={t("common.retry", lang)} onClick={fetchStaff} />
        </>
      ) : null}
      {load.status === "ok" ? <div className="rule-list">{load.staff.map((s) => (
            <BigButton
              row
              initial={s.name.charAt(0)}
              key={s.id}
              label={s.name}
              subtitle={ROLE_LABELS[s.roleKey][lang]}
              onClick={() => router.push(pageUrl("/staff/language", { staff: s.id }))}
            />
          ))}</div> : null}
    </main>
  );
}
