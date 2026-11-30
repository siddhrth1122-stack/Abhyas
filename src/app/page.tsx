"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { ModeBadge, useConfig } from "@/components/ModeBadge";
import { t } from "@/lib/copy";
import { useLang } from "@/lib/lang";
import { missingVoiceSupport, type Missing } from "@/lib/voice/support";

// S1 Start (spec 3.3, design S1). No "Peeche" here.
export default function StartPage() {
  const lang = useLang();
  const cfg = useConfig();
  const router = useRouter();
  const [missing, setMissing] = useState<Missing[]>([]);
  const [showN1, setShowN1] = useState(false);

  // Checked after mount so the server render and the first client render match.
  useEffect(() => setMissing(missingVoiceSupport()), []);

  function onStaff() {
    if (missingVoiceSupport().length > 0) setShowN1(true);
    else router.push("/staff");
  }

  return (
    <main className="mx-auto flex max-w-[480px] flex-col gap-4 p-4 lg:max-w-[720px] lg:p-8 lg:my-8 lg:rounded-2xl lg:bg-white lg:shadow-sm">
      <header className="flex items-start justify-between gap-4">
        <span className="text-lg font-semibold">{t("app.name", lang)}</span>
        <ModeBadge config={cfg.config} />
      </header>
      <div className="flex justify-end">
        <LanguageSwitch value={lang} />
      </div>
      {missing.length > 0 ? <Banner>{t("unsupported.banner", lang)}</Banner> : null}
      <h1 className="text-3xl font-semibold">{t("app.name", lang)}</h1>
      <p className="text-base">{t("app.tagline", lang)}</p>
      <BigButton label={t("start.owner", lang)} subtitle={t("start.ownerSub", lang)} onClick={() => router.push("/owner")} />
      <BigButton label={t("start.staff", lang)} subtitle={t("start.staffSub", lang)} onClick={onStaff} />
      {showN1 ? (
        // PM-5: "Peeche" on N1 after a tap on Staff closes the overlay.
        <FullScreenNotice notice={{ kind: "unsupported", missing: missingVoiceSupport() }} lang={lang} onBack={() => setShowN1(false)} />
      ) : null}
    </main>
  );
}
