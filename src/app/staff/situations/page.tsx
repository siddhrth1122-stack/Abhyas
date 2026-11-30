"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { PersonaCard } from "@/components/PersonaCard";
import { SituationCard } from "@/components/SituationCard";
import { t } from "@/lib/copy";
import { isLang, useLang } from "@/lib/lang";
import { LLM_SEED_SITUATION_IDS } from "@/lib/seed/llmSeedIds";
import type { Difficulty, Persona, Situation, Staff } from "@/lib/types";

type ListedSituation = Omit<Situation, "personas"> & { personas: Omit<Persona, "script">[] };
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
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const fetchAll = useCallback(() => {
    if (!staffId || !isLang(langParam)) {
      setLoad({ status: "invalid" });
      return;
    }
    setLoad({ status: "loading" });
    const get = <T,>(url: string) =>
      fetch(url).then((res) => (res.ok ? (res.json() as Promise<T>) : Promise.reject(new Error(url))));
    Promise.all([get<{ staff: Staff[] }>("/api/staff"), get<{ situations: ListedSituation[] }>("/api/situations")])
      .then(([staffBody, situBody]) => {
        if (!staffBody.staff.some((s) => s.id === staffId)) {
          setLoad({ status: "invalid" });
          return;
        }
        // Staff screens list only situations with at least one persona (spec 2.9).
        setLoad({ status: "ok", situations: situBody.situations.filter((s) => s.personas.length > 0) });
      })
      .catch(() => setLoad({ status: "error" }));
  }, [staffId, langParam]);

  useEffect(fetchAll, [fetchAll]);

  const situations = load.status === "ok" ? load.situations : [];
  const selected = situations.find((s) => s.id === selectedId) ?? situations[0];
  const personas = selected
    ? [...selected.personas].sort((a, b) => ORDER.indexOf(a.difficulty) - ORDER.indexOf(b.difficulty))
    : [];

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[1120px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm lg:grid lg:grid-cols-2 lg:gap-6">
      <header className="flex items-start justify-between gap-4 lg:col-span-2">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <Link
        href={`/staff/language?staff=${encodeURIComponent(staffId ?? "")}`}
        className="flex min-h-12 items-center self-start text-base text-slate-900 underline lg:col-span-2"
      >
        {t("common.back", lang)}
      </Link>
      {cfg.status === "error" ? (
        // U-1 (final) and PM-17: GET /api/config failed.
        <Banner>
          <span>{t("error.load", lang)}</span>
          <BigButton label={t("common.retry", lang)} onClick={cfg.retry} />
        </Banner>
      ) : null}
      <h1 className="text-2xl font-semibold lg:col-span-2">{t("situ.title", lang)}</h1>
      {load.status === "loading" ? <p className="text-base lg:col-span-2">{t("common.loading", lang)}</p> : null}
      {load.status === "ok" ? (
        <>
          <div className="contents lg:flex lg:flex-col lg:gap-4">
          {situations.map((s) => (
            <SituationCard key={s.id} title={s.title[lang]} selected={s.id === selected?.id} onSelect={() => setSelectedId(s.id)} />
          ))}
          </div>
          <div className="contents lg:flex lg:flex-col lg:gap-4">
          <h2 className="text-xl font-semibold">{t("persona.title", lang)}</h2>
          {personas.map((p) => {
            const owner = selected?.source === "owner" || (selected !== undefined && LLM_SEED_SITUATION_IDS.includes(selected.id));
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
                  router.push(
                    `/practice?staff=${encodeURIComponent(staffId ?? "")}&lang=${lang}&situation=${encodeURIComponent(
                      selected?.id ?? "",
                    )}&persona=${encodeURIComponent(p.id)}`,
                  )
                }
              />
            );
          })}
          </div>
        </>
      ) : null}
      {load.status === "invalid" || load.status === "error" ? (
        <FullScreenNotice
          notice={{
            kind: "error",
            message: "error.load",
            onRetry: load.status === "invalid" ? () => window.location.reload() : fetchAll,
          }}
          lang={lang}
          onBack={() => router.push(`/staff/language?staff=${encodeURIComponent(staffId ?? "")}`)}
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
