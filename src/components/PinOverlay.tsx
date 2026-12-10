"use client";

import { useState } from "react";
import { BigButton } from "@/components/BigButton";
import { Field } from "@/components/Field";
import { t, type CopyKey } from "@/lib/copy";
import type { Lang } from "@/lib/types";

export type PinOutcome = { ok: true } | { ok: false; key: CopyKey; locked?: boolean };

// M2 PIN overlay (design.md M2, DD-7): the FullScreenNotice frame with a masked 4-digit field. Five wrong PINs lock the
// field and the button (AC-14). The caller moves on after `ok`.
export function PinOverlay({
  lang,
  onSubmit,
  onClose,
}: {
  lang: Lang;
  onSubmit: (pin: string) => Promise<PinOutcome>;
  onClose: () => void;
}) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<CopyKey | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const out = await onSubmit(pin);
    setBusy(false);
    if (!out.ok) {
      setError(out.key);
      setPin("");
      if (out.locked) setLocked(true);
    }
  }

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 overflow-y-auto bg-white">
      <div className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8">
        <button type="button" onClick={onClose} className="min-h-12 self-start text-base text-slate-900 underline">
          {t("common.back", lang)}
        </button>
        <h1 className="text-2xl font-semibold">{t("smode.pinTitle", lang)}</h1>
        <Field
          id="pin"
          label={t("smode.pinTitle", lang)}
          error={error ? t(error, lang) : null}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          maxLength={4}
          disabled={locked}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <BigButton label={t("auth.continue", lang)} disabled={pin.length !== 4 || busy || locked} onClick={() => void submit()} />
        {busy ? <p className="text-base">{t("common.loading", lang)}</p> : null}
      </div>
    </div>
  );
}
