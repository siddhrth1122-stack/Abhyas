"use client";

import { useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { Field } from "@/components/Field";
import { t, type CopyKey } from "@/lib/copy";
import type { Lang } from "@/lib/types";

export type VerifyOutcome = { ok: true } | { ok: false; key: CopyKey; lock?: boolean };
export type ResendOutcome = { ok: true; demoCode?: string } | { ok: false; key: CopyKey };

// A3 Code entry (design.md A3): a phase of A2, A5 and the O6 email change.
// `info` is the plain text above the field in email mode; `demoCode` shows the on-screen code in demo OTP mode.
// A `lock` outcome (5 wrong codes, phone already in use) disables Verify until the page is left.
export function CodeEntry({
  lang,
  demoCode,
  info,
  onVerify,
  onResend,
}: {
  lang: Lang;
  demoCode: string | null;
  info: CopyKey | null;
  onVerify: (code: string) => Promise<VerifyOutcome>;
  onResend: () => Promise<ResendOutcome>;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<CopyKey | null>(null);
  const [resent, setResent] = useState(false);
  const [shownCode, setShownCode] = useState(demoCode);

  async function verify() {
    setBusy(true);
    setError(null);
    setResent(false);
    const out = await onVerify(code);
    setBusy(false);
    if (!out.ok) {
      setError(out.key);
      if (out.lock) setLocked(true);
    }
  }

  async function resend() {
    setError(null);
    setResent(false);
    const out = await onResend();
    if (out.ok) {
      setResent(true);
      if (out.demoCode) setShownCode(out.demoCode);
    } else setError(out.key);
  }

  return (
    <div className="flex flex-col gap-5 py-2">
      <h1 className="serif text-title">{t("otp.title", lang)}</h1>
      {shownCode ? <Banner>{t("otp.demoCode", lang, { code: shownCode })}</Banner> : null}
      {info ? <p className="text-body">{t(info, lang)}</p> : null}
      <Field
        id="code"
        label={t("otp.label", lang)}
        error={error ? t(error, lang) : null}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
      />
      {resent ? <p className="text-body text-ink-2">{t("otp.resent", lang)}</p> : null}
      <BigButton label={t("otp.verify", lang)} disabled={code.length !== 6 || busy || locked} onClick={() => void verify()} />
      {busy ? <p className="text-body">{t("common.loading", lang)}</p> : null}
      <button type="button" onClick={() => void resend()} className="flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
        {t("otp.resend", lang)}
      </button>
    </div>
  );
}
