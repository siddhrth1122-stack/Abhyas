"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { NavLink } from "@/components/NavLink";
import { buildUrl, callApi, pageUrl, useMe } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import type { Lang, Text3 } from "@/lib/types";

type StaffProgress = {
  staffId: string;
  name: string;
  weeks: string[];
  rows: { situationId: string; title: Text3; best: Record<string, number> }[];
};
type Cert = { earned: boolean; done: number; total: number };
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; staff: StaffProgress[]; certs: Record<string, Cert> };

function weekLabel(week: string, lang: Lang): string {
  const date = new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${week}T00:00:00Z`),
  );
  return t("progress.week", lang, { date });
}

// P1 Progress (design.md R2-5, spec 5.7, OQ-18, OQ-30, AC-41). One table per staff member; under each, the
// certificate link when earned (C1) or the progress toward it.
function ProgressPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const me = useMe();
  const staffParam = useSearchParams().get("staff");
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const fetchData = useCallback(() => {
    setLoad({ status: "loading" });
    void (async () => {
      const prog = await callApi<{ staff: StaffProgress[] }>("GET", buildUrl("/api/progress", { staffId: staffParam }));
      if (prog.status === 401) {
        router.replace("/login?ended=1");
        return;
      }
      if (!prog.ok || !prog.data) {
        setLoad({ status: "error" });
        return;
      }
      const list = prog.data.staff;
      const results = await Promise.all(
        list.map((s) => callApi<Cert>("GET", buildUrl("/api/certificate", { staffId: s.staffId }))),
      );
      if (results.some((r) => !r.ok || !r.data)) {
        setLoad({ status: "error" });
        return;
      }
      setLoad({ status: "ok", staff: list, certs: Object.fromEntries(list.map((s, i) => [s.staffId, results[i].data as Cert])) });
    })();
  }, [staffParam, router]);

  useEffect(fetchData, [fetchData]);

  // "Peeche": S4 for a staff member (S4 needs the language), O1 for the owner.
  const signedInStaff = me.status === "ok" && me.me.context === "staff";
  const isStaffView = staffParam !== null || signedInStaff;
  const back = isStaffView ? buildUrl("/staff/situations", { staff: staffParam, lang }) : "/owner";

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface">
      <header className="flex items-start justify-between gap-4">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <NavLink href={back} back>{t("common.back", lang)}</NavLink>
      <h1 className="serif text-title">{t("progress.title", lang)}</h1>
      {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
      {load.status === "ok"
        ? load.staff.map((s) => {
            const cert = load.certs[s.staffId];
            const th = "border-b border-rule-dark px-3 py-2 text-left text-small font-semibold text-ink-2";
            const td = "border-b border-rule px-3 py-2";
            return (
              <section key={s.staffId} className="flex flex-col gap-4 border-t-2 border-rule-dark pt-4" data-testid="progress-staff">
                <h2 className="serif text-heading font-semibold">{s.name}</h2>
                {s.rows.length === 0 ? (
                  <p className="text-body">{t("dash.empty", lang)}</p>
                ) : (
                  <div className="w-full overflow-x-auto">
                    <table className="min-w-full text-body">
                      <thead>
                        <tr>
                          <th className={th}>{t("dash.situation", lang)}</th>
                          {s.weeks.map((w) => (
                            <th key={w} className={th}>
                              {weekLabel(w, lang)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {s.rows.map((r) => (
                          <tr key={r.situationId}>
                            <td className={td}>{r.title[lang]}</td>
                            {s.weeks.map((w) => (
                              <td key={w} className={td}>
                                {r.best[w] ?? "-"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {cert.earned ? (
                  <NavLink href={buildUrl("/certificate", { staff: staffParam ?? (signedInStaff ? null : s.staffId) })}>
                    {t("cert.view", lang)}
                  </NavLink>
                ) : (
                  <p className="rounded-xl bg-primary-tint px-4 py-3 text-body text-ink">{t("cert.notYet", lang, { done: cert.done, total: cert.total })}</p>
                )}
              </section>
            );
          })
        : null}
      {load.status === "error" ? (
        <FullScreenNotice
          notice={{ kind: "error", message: "error.load", onRetry: fetchData }}
          lang={lang}
          onBack={() => router.push(pageUrl(isStaffView ? back : "/owner"))}
        />
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ProgressPage />
    </Suspense>
  );
}
