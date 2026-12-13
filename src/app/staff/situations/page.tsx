"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { NavLink } from "@/components/NavLink";
import { PersonaCard } from "@/components/PersonaCard";
import { ReminderBox } from "@/components/ReminderBox";
import { SituationCard } from "@/components/SituationCard";
import { withBiz } from "@/lib/client/api";
import { buildUrl } from "@/lib/client/authApi";
import { useBusiness } from "@/lib/client/business";
import { resolveStaff, staffUrl } from "@/lib/client/staffContext";
import { t } from "@/lib/copy";
import { isLang, useLang } from "@/lib/lang";
import { needsLlm } from "@/lib/needsLlm";
import type { Difficulty, Persona, Situation } from "@/lib/types";

type ListedSituation = Omit<Situation, "personas"> & { personas: (Omit<Persona, "script"> & { scripted: boolean })[] };
type Load =
  | { status: "loading" }
  | { status: "invalid" } // missing or unknown query parameter (PM-9)
  | { status: "error" } // a load failed (PM-7, spec 6)
  | { status: "ok"; situations: ListedSituation[] };

const ORDER: Difficulty[] = ["easy", "medium", "hard"];

// S4 Situation and persona (spec 3.3, design S4).
function SituationsPage() {
  const storedLang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const params = useSearchParams();
  const staffId = params.get("staff");
  const langParam = params.get("lang");
  const lang = isLang(langParam) ? langParam : storedLang;
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const biz = useBusiness(); // WP-W: wording by business type
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const guestHeading = useRef<HTMLHeadingElement>(null);

  // Spec OQ-57: after a situation tap the guest list comes into view.
  function pickSituation(id: string) {
    setSelectedId(id);
    const h = guestHeading.current;
    if (!h || h.getBoundingClientRect().top < window.innerHeight / 2) return; // already in view (two columns on lg)
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    h.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  const fetchAll = useCallback(() => {
    if (!isLang(langParam)) {
      setLoad({ status: "invalid" });
      return;
    }
    setLoad({ status: "loading" });
    const get = <T,>(url: string) =>
      fetch(withBiz(url)).then((res) => (res.ok ? (res.json() as Promise<T>) : Promise.reject(new Error(url))));
    Promise.all([resolveStaff(staffId), get<{ situations: ListedSituation[] }>("/api/situations")])
      .then(([who, situBody]) => {
        if (who.status === "redirect") {
          router.replace(who.to);
          return;
        }
        if (who.status !== "ok") {
          setLoad({ status: who.status });
          return;
        }
        // Staff screens list only situations with at least one persona (spec 2.9).
        setLoad({ status: "ok", situations: situBody.situations.filter((s) => s.personas.length > 0) });
      })
      .catch(() => setLoad({ status: "error" }));
  }, [staffId, langParam, router]);

  useEffect(fetchAll, [fetchAll]);

  const status = load.status === "ok" ? biz.status : load.status; // WP-W: show the lists only once the business type is known
  const situations = load.status === "ok" ? load.situations : [];
  const selected = situations.find((s) => s.id === selectedId) ?? situations[0];
  const personas = selected
    ? [...selected.personas].sort((a, b) => ORDER.indexOf(a.difficulty) - ORDER.indexOf(b.difficulty))
    : [];

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-0 lg:min-h-screen lg:border-x lg:border-rule lg:bg-surface lg:grid lg:grid-cols-2 lg:gap-6">
      <header className="flex items-start justify-between gap-4 lg:col-span-2">
        <span className="serif text-heading font-semibold text-primary">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <NavLink href={buildUrl("/staff/language", { staff: staffId })} back className="lg:col-span-2">
        {t("common.back", lang)}
      </NavLink>
      {cfg.status === "error" ? (
        // U-1 (final) and PM-17: GET /api/config failed.
        <Banner>
          <span>{t("error.load", lang)}</span>
          <BigButton label={t("common.retry", lang)} onClick={cfg.retry} />
        </Banner>
      ) : null}
      <h1 className="serif text-title lg:col-span-2">{t("situ.title", lang)}</h1>
      {status === "loading" ? <p className="text-body lg:col-span-2">{t("common.loading", lang)}</p> : null}
      {status === "ok" ? (
        <>
          <div className="rule-list lg:self-start">
          {situations.map((s) => (
            <SituationCard key={s.id} title={s.title[lang]} selected={s.id === selected?.id} onSelect={() => pickSituation(s.id)} />
          ))}
          </div>
          <div className="flex flex-col gap-4">
          <h2 ref={guestHeading} className="scroll-mt-4 text-heading font-semibold">{t("persona.title", lang, {}, biz.wording)}</h2>
          <div className="rule-list">
          {personas.map((p) => {
            const owner = selected !== undefined && needsLlm(selected);
            // PM-16 while loading; U-1 on failure; spec 3.3 S4 when the LLM is inactive.
            const llmOff = cfg.status === "ok" && !cfg.config.llm.active;
            const disabled = owner && (cfg.status !== "ok" || llmOff);
            return (
              <PersonaCard
                key={p.id}
                persona={p}
                lang={lang}
                disabled={disabled}
                keyNotSet={owner && (cfg.status === "error" || llmOff)}
                needsKey={owner && llmOff}
                onSelect={() =>
                  router.push(staffUrl("/practice", staffId, { lang, situation: selected?.id ?? "", persona: p.id }))
                }
              />
            );
          })}
          </div>
          <NavLink href={buildUrl("/progress", { staff: staffId })}>{t("progress.mine", lang)}</NavLink>
          <ReminderBox lang={lang} />
          </div>
        </>
      ) : null}
      {status === "invalid" || status === "error" ? (
        <FullScreenNotice
          notice={{
            kind: "error",
            message: "error.load",
            onRetry: status === "invalid" ? () => window.location.reload() : fetchAll,
          }}
          lang={lang}
          onBack={() => router.push(staffUrl("/staff/language", staffId))}
        />
      ) : null}
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <SituationsPage />
    </Suspense>
  );
}
