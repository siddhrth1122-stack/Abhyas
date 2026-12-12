"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { logEvent } from "@/lib/client/log";
import { t, type CopyKey } from "@/lib/copy";
import type { Lang } from "@/lib/types";
import type { Missing } from "@/lib/voice/support";

// Full-screen overlays (spec 3.3, design N1, N2, N3, N4).
export type Notice =
  | { kind: "unsupported"; missing: Missing[] }
  | { kind: "insecure" }
  | { kind: "mic"; onRetry: () => void }
  | { kind: "error"; message: Extract<CopyKey, "error.network" | "error.load" | "error.generic" | "practice.demoLimit" | "practice.demoLimitTrial">; onRetry: () => void };

export function FullScreenNotice({ notice, lang, onBack }: { notice: Notice; lang: Lang; onBack: () => void }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    setUrl(window.location.href);
    // Spec 2.10 and 6: log when the notice is shown.
    if (notice.kind === "unsupported") logEvent("unsupported_browser", { missing: notice.missing });
    if (notice.kind === "insecure") logEvent("insecure_context", { origin: window.location.origin });
  }, [notice.kind]); // once per shown notice, not on every render

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-y-auto bg-white">
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8">
        <button type="button" onClick={onBack} className="min-h-12 self-start text-base text-slate-900 underline">
          {t("common.back", lang)}
        </button>
        {notice.kind === "unsupported" ? (
          <>
            <h1 className="text-2xl font-semibold">{t("unsupported.title", lang)}</h1>
            <p className="text-base">{t("unsupported.body", lang)}</p>
            <input
              readOnly
              value={url}
              aria-label="URL"
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-12 w-full rounded-lg border border-slate-300 px-3 text-base"
            />
          </>
        ) : null}
        {notice.kind === "insecure" ? (
          <>
            <h1 className="text-2xl font-semibold">{t("insecure.title", lang)}</h1>
            <p className="text-base">{t("insecure.body", lang)}</p>
          </>
        ) : null}
        {notice.kind === "mic" ? (
          <>
            <h1 className="text-2xl font-semibold">{t("mic.title", lang)}</h1>
            <h2 className="text-xl font-semibold">{t("mic.desktopTitle", lang)}</h2>
            <p className="text-base">{t("mic.desktop1", lang)}</p>
            <p className="text-base">{t("mic.desktop2", lang)}</p>
            <p className="text-base">{t("mic.desktop3", lang)}</p>
            <h2 className="text-xl font-semibold">{t("mic.androidTitle", lang)}</h2>
            <p className="text-base">{t("mic.android1", lang)}</p>
            <p className="text-base">{t("mic.android2", lang)}</p>
            <p className="text-base">{t("mic.android3", lang)}</p>
            <p className="text-base">{t("mic.android4", lang)}</p>
            <BigButton label={t("mic.retry", lang)} onClick={notice.onRetry} />
          </>
        ) : null}
        {notice.kind === "error" ? (
          <>
            <h1 className="text-2xl font-semibold">{t("error.title", lang)}</h1>
            <p className="text-base text-red-600">{t(notice.message, lang)}</p>
            <BigButton label={t("common.retry", lang)} onClick={notice.onRetry} />
            <Link href="/" className="flex min-h-12 items-center text-base text-slate-900 underline">
              {t("result.home", lang)}
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}
