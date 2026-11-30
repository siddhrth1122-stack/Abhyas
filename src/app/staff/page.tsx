"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { Staff } from "@/lib/types";

type Load = { status: "loading" } | { status: "error" } | { status: "ok"; staff: Staff[] };

// S2 Staff picker (spec 3.3, design S2).
export default function StaffPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const fetchStaff = useCallback(() => {
    setLoad({ status: "loading" });
    fetch("/api/staff")
      .then((res) => (res.ok ? (res.json() as Promise<{ staff: Staff[] }>) : Promise.reject(new Error("staff"))))
      .then((body) => setLoad({ status: "ok", staff: body.staff }))
      .catch(() => setLoad({ status: "error" }));
  }, []);

  useEffect(fetchStaff, [fetchStaff]);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm">
      <header className="flex items-start justify-between gap-4">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <Link href="/" className="flex min-h-12 items-center self-start text-base text-slate-900 underline">
        {t("common.back", lang)}
      </Link>
      <h1 className="text-2xl font-semibold">{t("staff.title", lang)}</h1>
      <p className="text-base">{t("staff.subtitle", lang)}</p>
      {load.status === "loading" ? <p className="text-base">{t("common.loading", lang)}</p> : null}
      {load.status === "error" ? (
        <>
          <p className="text-base text-red-600">{t("error.load", lang)}</p>
          <BigButton label={t("common.retry", lang)} onClick={fetchStaff} />
        </>
      ) : null}
      {load.status === "ok"
        ? load.staff.map((s) => (
            <BigButton
              key={s.id}
              label={s.name}
              onClick={() => router.push(`/staff/language?staff=${encodeURIComponent(s.id)}`)}
            />
          ))
        : null}
    </main>
  );
}
