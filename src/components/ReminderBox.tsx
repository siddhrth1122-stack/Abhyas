"use client";

import { useEffect, useState } from "react";
import { callApi, onDemoPath, type Me } from "@/lib/client/authApi";
import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// S4 reminder box (design.md R2-5, spec 5.7, architecture R2-12, AD-R2-16). Shown only to a signed-in staff member
// (GET /api/me context "staff"), when push is configured (GET /api/config push.enabled) and the app runs installed
// (display-mode standalone). Never in Staff mode or demo, and not at all with VAPID keys empty (AC-45).

type State = "hidden" | "idle" | "busy" | "on" | "denied" | "error";

export function ReminderBox({ lang }: { lang: Lang }) {
  const [state, setState] = useState<State>("hidden");
  const [publicKey, setPublicKey] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const supported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window &&
      window.matchMedia("(display-mode: standalone)").matches;
    if (!supported || onDemoPath()) return;
    void (async () => {
      const [cfg, me] = await Promise.all([
        callApi<{ push?: { enabled: boolean; publicKey: string | null } }>("GET", "/api/config"),
        callApi<Me>("GET", "/api/me"),
      ]);
      const push = cfg.data?.push;
      if (!live || !push?.enabled || !push.publicKey || me.data?.context !== "staff") return;
      setPublicKey(push.publicKey);
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready.catch(() => null);
      const existing = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
      if (live) setState(existing && Notification.permission === "granted" ? "on" : "idle");
    })();
    return () => {
      live = false;
    };
  }, []);

  async function allow() {
    if (!publicKey) return;
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
      const json = sub.toJSON();
      const res = await callApi("POST", "/api/push/subscribe", {
        endpoint: sub.endpoint,
        keys: { p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "" },
        lang,
      });
      setState(res.ok ? "on" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "hidden") return null;
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900 shadow-sm">
      <h2 className="text-lg font-semibold">{t("remind.title", lang)}</h2>
      <p>{t("remind.body", lang)}</p>
      {state === "on" ? <p role="status">{t("remind.on", lang)}</p> : null}
      {state === "denied" ? <p role="status">{t("remind.denied", lang)}</p> : null}
      {state === "error" ? <p role="status">{t("error.generic", lang)}</p> : null}
      {state === "idle" || state === "busy" || state === "error" ? (
        <button
          type="button"
          onClick={() => void allow()}
          disabled={state === "busy"}
          className="min-h-12 self-start rounded-2xl bg-teal-700 px-4 text-base text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {t("remind.allow", lang)}
        </button>
      ) : null}
    </section>
  );
}
