"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { ConsentNotice } from "@/components/ConsentNotice";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { PageShell } from "@/components/PageShell";
import { callApi } from "@/lib/client/authApi";
import { t, type CopyKey } from "@/lib/copy";
import { PRIVACY_NOTICE_VERSION } from "@/lib/validation";

// A7 Consent (design.md R2-1; spec 5.4, OQ-33, AC-13, AC-14). `/consent` is the signed-in staff member's first screen;
// `/consent?staff=` is the first pick of a staff member in Staff mode (no log out there, "Peeche" goes to M1).
function ConsentPage() {
  const router = useRouter();
  const staffId = useSearchParams().get("staff");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CopyKey | null>(null);
  const [staffName, setStaffName] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (staffId === null) return;
    let live = true;
    void callApi<{ staff: { id: string; name: string }[] }>("GET", "/api/staff").then((r) => {
      if (!live) return;
      const found = r.data?.staff.find((s) => s.id === staffId);
      if (r.ok && found) setStaffName(found.name);
      else if (r.status === 401) router.replace("/login?ended=1");
      else if (r.status === 403) router.replace("/staff-mode");
      else setLoadFailed(true);
    });
    return () => {
      live = false;
    };
  }, [staffId, router]);

  async function agree() {
    setBusy(true);
    setError(null);
    const r = await callApi("POST", "/api/consent", staffId === null ? { noticeVersion: PRIVACY_NOTICE_VERSION } : { noticeVersion: PRIVACY_NOTICE_VERSION, staffId });
    setBusy(false);
    if (r.ok) {
      router.replace(staffId === null ? "/staff/language" : `/staff/language?staff=${encodeURIComponent(staffId)}`);
      return;
    }
    if (r.status === 401) router.replace("/login?ended=1");
    else setError("error.generic");
  }

  async function logout() {
    await callApi("POST", "/api/auth/logout");
    router.replace("/");
  }

  return (
    <PageShell back={staffId === null ? undefined : { href: "/staff-mode" }}>
      {(lang) => (
        <>
          {staffId !== null ? <p className="text-base font-semibold">{t("smode.label", lang)}</p> : null}
          {staffName ? <h1 className="text-2xl font-semibold">{staffName}</h1> : null}
          <ConsentNotice lang={lang} checked={checked} onChange={setChecked} heading={staffName ? "h2" : "h1"} />
          <BigButton label={t("auth.continue", lang)} disabled={!checked || busy || (staffId !== null && staffName === null)} onClick={() => void agree()} />
          {busy ? <p className="text-base">{t("common.loading", lang)}</p> : null}
          {error ? <p role="alert" className="text-base text-red-600">{t(error, lang)}</p> : null}
          {staffId === null ? (
            <button type="button" onClick={() => void logout()} className="flex min-h-12 items-center self-start text-base text-slate-900 underline">
              {t("auth.logout", lang)}
            </button>
          ) : null}
          {loadFailed ? (
            <FullScreenNotice
              notice={{ kind: "error", message: "error.load", onRetry: () => window.location.reload() }}
              lang={lang}
              onBack={() => router.push("/staff-mode")}
            />
          ) : null}
        </>
      )}
    </PageShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ConsentPage />
    </Suspense>
  );
}
