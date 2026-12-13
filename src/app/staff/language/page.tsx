"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { NavLink } from "@/components/NavLink";
import { callApi } from "@/lib/client/authApi";
import { resolveStaff, staffHome, staffUrl, type StaffRef } from "@/lib/client/staffContext";
import { t } from "@/lib/copy";
import { LANG_NAMES, LANGS, setLang, useLang } from "@/lib/lang";

// S3 Language (spec 3.3, design S3). `?staff=` must be an id from GET /api/staff (PM-9) on the demo path and in Staff
// mode; a signed-in staff member has no `staff=` (the id comes from the session) and gets `auth.logout` instead of
// "Peeche" (design.md DD-3).
function LanguagePage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const staffId = useSearchParams().get("staff");
  const [status, setStatus] = useState<"loading" | "invalid" | "ok">("loading");
  const [staff, setStaff] = useState<StaffRef | null>(null);

  useEffect(() => {
    let live = true;
    void resolveStaff(staffId).then((r) => {
      if (!live) return;
      if (r.status === "redirect") router.replace(r.to);
      else if (r.status === "ok") {
        setStaff(r.staff);
        setStatus("ok");
      } else setStatus("invalid");
    });
    return () => {
      live = false;
    };
  }, [staffId, router]);

  async function logout() {
    await callApi("POST", "/api/auth/logout");
    router.replace("/");
  }

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface">
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      {staff && staff.context !== "staff" ? (
        <NavLink href={staff.context === "demo" ? "/staff" : "/staff-mode"} back>{t("common.back", lang)}</NavLink>
      ) : null}
      <h1 className="serif text-title">{t("lang.title", lang)}</h1>
      {status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
      {status === "ok" ? <div className="rule-list">{LANGS.map((choice) => (
            <BigButton
              row
              key={choice}
              label={LANG_NAMES[choice]}
              checked={choice === lang}
              onClick={() => {
                setLang(choice);
                router.push(staffUrl("/staff/situations", staffId, { lang: choice }));
              }}
            />
          ))}</div> : null}
      {status === "ok" && staffId === null ? (
        <button type="button" onClick={() => void logout()} className="flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
          {t("auth.logout", lang)}
        </button>
      ) : null}
      {status === "invalid" ? (
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: () => window.location.reload() }}
          lang={lang}
          onBack={() => router.push(staff ? staffHome(staff) : "/")}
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
