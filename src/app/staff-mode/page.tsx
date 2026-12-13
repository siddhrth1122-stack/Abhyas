"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BigButton } from "@/components/BigButton";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { PageShell } from "@/components/PageShell";
import { PinOverlay, type PinOutcome } from "@/components/PinOverlay";
import { ROLE_LABELS } from "@/lib/businessTypes";
import { pinErrorKey } from "@/lib/client/authErrors";
import { callApi, type Me } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import type { RoleKey } from "@/lib/types";

type StaffItem = { id: string; name: string; roleKey: RoleKey; consented: boolean };
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; staff: StaffItem[] };

// M1 Staff mode picker and M2 PIN overlay (design.md R2-1; spec 5.4, AC-14). Round-1 S2 layout, no "Peeche".
export default function StaffModePage() {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [pinOpen, setPinOpen] = useState(false);

  const fetchAll = useCallback(() => {
    setLoad({ status: "loading" });
    void Promise.all([callApi<Me>("GET", "/api/me"), callApi<{ staff: StaffItem[] }>("GET", "/api/staff")]).then(([me, list]) => {
      if (me.status === 401 || list.status === 401) {
        router.replace("/login?ended=1");
        return;
      }
      // Only a device in Staff mode belongs here (DD-4): an owner goes to O1, staff to S3.
      if (me.ok && me.data && me.data.context !== "staffMode") {
        router.replace(me.data.context === "owner" ? "/owner" : me.data.context === "staff" ? "/staff/language" : "/");
        return;
      }
      setLoad(list.ok && list.data ? { status: "ok", staff: list.data.staff } : { status: "error" });
    });
  }, [router]);

  useEffect(fetchAll, [fetchAll]);

  async function exit(pin: string): Promise<PinOutcome> {
    const r = await callApi("POST", "/api/session/staff-mode/exit", { pin });
    if (r.ok) {
      router.replace("/owner");
      return { ok: true };
    }
    return { ok: false, key: pinErrorKey(r.code), locked: r.code === "pin_locked" };
  }

  return (
    <PageShell>
      {(lang) => (
        <>
          <p className="text-body font-semibold">{t("smode.label", lang)}</p>
          <h1 className="serif text-title">{t("staff.title", lang)}</h1>
          <p className="text-body">{t("staff.subtitle", lang)}</p>
          {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
          {load.status === "ok" && load.staff.length === 0 ? <p className="text-body">{t("smode.empty", lang)}</p> : null}
          {load.status === "ok" ? <div className="rule-list">{load.staff.map((s) => (
                <BigButton
                  row
                  initial={s.name.charAt(0)}
                  key={s.id}
                  label={s.name}
                  subtitle={ROLE_LABELS[s.roleKey][lang]}
                  // OQ-33: A7 first when this staff member has no earlier consent.
                  onClick={() => router.push(`${s.consented ? "/staff/language" : "/consent"}?staff=${encodeURIComponent(s.id)}`)}
                />
              ))}</div> : null}
          {load.status === "error" ? (
            <FullScreenNotice notice={{ kind: "error", message: "error.load", onRetry: fetchAll }} lang={lang} onBack={fetchAll} />
          ) : null}
          <button type="button" onClick={() => setPinOpen(true)} className="flex min-h-12 items-center self-start text-body text-primary underline underline-offset-4">
            {t("smode.exit", lang)}
          </button>
          {pinOpen ? <PinOverlay lang={lang} onSubmit={exit} onClose={() => setPinOpen(false)} /> : null}
        </>
      )}
    </PageShell>
  );
}
