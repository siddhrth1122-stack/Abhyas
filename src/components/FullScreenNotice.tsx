"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { BackArrow } from "@/components/NavLink";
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
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-y-auto bg-surface">
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8">
        <button type="button" onClick={onBack} className="flex min-h-12 items-center gap-1 self-start text-body text-primary">
          <BackArrow />
          {t("common.back", lang)}
        </button>
        {notice.kind === "unsupported" ? (
          <>
            <h1 className="serif text-title">{t("unsupported.title", lang)}</h1>
            <p className="text-body">{t("unsupported.body", lang)}</p>
            <input
              readOnly
              value={url}
              aria-label="URL"
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-12 w-full rounded-md border border-ink-3 bg-surface px-3 text-body"
            />
          </>
        ) : null}
        {notice.kind === "insecure" ? (
          <>
            <h1 className="serif text-title">{t("insecure.title", lang)}</h1>
            <p className="text-body">{t("insecure.body", lang)}</p>
          </>
        ) : null}
        {notice.kind === "mic" ? (
          <>
            <h1 className="serif text-title">{t("mic.title", lang)}</h1>
            <div className="android-only flex flex-col gap-4">
            <h2 className="serif text-heading font-semibold">{t("mic.desktopTitle", lang)}</h2>
            <p className="text-body">{t("mic.desktop1", lang)}</p>
            <p className="text-body">{t("mic.desktop2", lang)}</p>
            <p className="text-body">{t("mic.desktop3", lang)}</p>
            <h2 className="serif text-heading font-semibold">{t("mic.androidTitle", lang)}</h2>
            <p className="text-body">{t("mic.android1", lang)}</p>
            <p className="text-body">{t("mic.android2", lang)}</p>
            <p className="text-body">{t("mic.android3", lang)}</p>
            <p className="text-body">{t("mic.android4", lang)}</p>
            </div>
            <BigButton label={t("mic.retry", lang)} onClick={notice.onRetry} />
          </>
        ) : null}
        {notice.kind === "error" ? (
          <>
            <h1 className="serif text-title">{t("error.title", lang)}</h1>
            <p className="text-body text-danger">{t(notice.message, lang)}</p>
            <BigButton label={t("common.retry", lang)} onClick={notice.onRetry} />
            <Link href="/" className="flex min-h-12 items-center text-body text-primary underline underline-offset-4">
              {t("result.home", lang)}
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}
