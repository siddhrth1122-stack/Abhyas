"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { t } from "@/lib/copy";
import { LANG_NAMES, LANGS, setLang, useLang } from "@/lib/lang";
import type { Staff } from "@/lib/types";

// S3 Language (spec 3.3, design S3). `?staff=` must be an id from GET /api/staff (PM-9).
function LanguagePage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const staffId = useSearchParams().get("staff");
  const [status, setStatus] = useState<"loading" | "invalid" | "ok">("loading");

  useEffect(() => {
    if (!staffId) {
      setStatus("invalid");
      return;
    }
    fetch("/api/staff")
      .then((res) => (res.ok ? (res.json() as Promise<{ staff: Staff[] }>) : Promise.reject(new Error("staff"))))
      .then((body) => setStatus(body.staff.some((s) => s.id === staffId) ? "ok" : "invalid"))
      .catch(() => setStatus("invalid"));
  }, [staffId]);

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm">
      <header className="flex items-start justify-between gap-4">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <Link href="/staff" className="flex min-h-12 items-center self-start text-base text-slate-900 underline">
        {t("common.back", lang)}
      </Link>
      <h1 className="text-2xl font-semibold">{t("lang.title", lang)}</h1>
      {status === "loading" ? <p className="text-base">{t("common.loading", lang)}</p> : null}
      {status === "ok"
        ? LANGS.map((choice) => (
            <BigButton
              key={choice}
              label={LANG_NAMES[choice]}
              checked={choice === lang}
              onClick={() => {
                setLang(choice);
                router.push(`/staff/situations?staff=${encodeURIComponent(staffId ?? "")}&lang=${choice}`);
              }}
            />
          ))
        : null}
      {status === "invalid" ? (
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: () => window.location.reload() }}
          lang={lang}
          onBack={() => router.push("/staff")}
        />
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LanguagePage />
    </Suspense>
  );
}
