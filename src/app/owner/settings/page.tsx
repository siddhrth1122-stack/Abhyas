"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { CodeEntry, type ResendOutcome, type VerifyOutcome } from "@/components/CodeEntry";
import { Field } from "@/components/Field";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { PageShell } from "@/components/PageShell";
import { PlanPicker } from "@/components/PlanPicker";
import { sendErrorKey, verifyErrorKey } from "@/lib/client/authErrors";
import { callApi, useAuthConfig, useMe } from "@/lib/client/authApi";
import { t, type CopyKey } from "@/lib/copy";
import type { PlanKey } from "@/lib/types";
import { emailField } from "@/lib/validation";

type StartBody = { ok: true; demoCode?: string };

// O6 Settings: email change (with A3 as a phase), plan, log out, delete business (design.md R2-1, R2-3; spec 5.3, 5.5,
// 5.11, AC-10, AC-22, AC-33). Not reachable for demo businesses or in Staff mode.
export default function SettingsPage() {
  const router = useRouter();
  const me = useMe();
  const auth = useAuthConfig();
  const [phase, setPhase] = useState<"main" | "code">("main");
  const [newEmail, setNewEmail] = useState("");
  const [emailError, setEmailError] = useState<CopyKey | null>(null);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [banner, setBanner] = useState<"settings.emailSaved" | "settings.planSaved" | null>(null);
  const [plan, setPlan] = useState<PlanKey | null>(null);
  const [planError, setPlanError] = useState<CopyKey | null>(null);
  const [confirmName, setConfirmName] = useState("");
  const [deleteError, setDeleteError] = useState<CopyKey | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (me.status === "denied" && me.httpStatus === 401) router.replace("/login?ended=1");
    if (me.status === "ok" && (me.me.context !== "owner" || me.me.business.isDemo)) {
      router.replace(me.me.context === "staffMode" ? "/staff-mode" : "/owner");
    }
  }, [me, router]);

  const business = me.status === "ok" && me.me.context === "owner" ? me.me.business : null;
  const currentPlan = business?.plan ?? null;
  const chosenPlan = plan ?? currentPlan;

  async function sendCode() {
    if (!emailField.safeParse(newEmail).success) {
      setEmailError("auth.emailInvalid");
      return;
    }
    setEmailError(null);
    setBusy(true);
    const r = await callApi<StartBody>("POST", "/api/owner/email/start", { email: newEmail.trim().toLowerCase() });
    setBusy(false);
    if (r.ok) {
      setDemoCode(r.data?.demoCode ?? null);
      setPhase("code");
    } else setEmailError(r.code === "bad_request" ? "auth.emailInvalid" : sendErrorKey(r.code));
  }

  async function verify(code: string): Promise<VerifyOutcome> {
    const r = await callApi("POST", "/api/owner/email/verify", { code });
    if (r.ok) {
      setBanner("settings.emailSaved");
      setNewEmail("");
      setPhase("main");
      me.reload();
      return { ok: true };
    }
    return { ok: false, key: verifyErrorKey(r.code), lock: r.code === "otp_locked" };
  }

  async function resend(): Promise<ResendOutcome> {
    const r = await callApi<StartBody>("POST", "/api/owner/email/start", { email: newEmail.trim().toLowerCase() });
    if (r.ok) return { ok: true, demoCode: r.data?.demoCode };
    return { ok: false, key: sendErrorKey(r.code) };
  }

  async function savePlan() {
    if (chosenPlan === null) return;
    setBusy(true);
    setPlanError(null);
    const r = await callApi("PATCH", "/api/business/plan", { plan: chosenPlan });
    setBusy(false);
    if (r.ok) {
      setBanner("settings.planSaved");
      setPlan(null);
      me.reload();
    } else setPlanError("error.generic");
  }

  async function logout() {
    await callApi("POST", "/api/auth/logout");
    router.replace("/");
  }

  async function deleteBusiness() {
    setBusy(true);
    setDeleteError(null);
    const r = await callApi("POST", "/api/business/delete", { confirmName });
    setBusy(false);
    if (r.ok) router.replace("/?deleted=1");
    else setDeleteError("error.generic");
  }

  return (
    <PageShell back={phase === "code" ? { onClick: () => setPhase("main") } : { href: "/owner" }}>
      {(lang) => {
        if (me.status === "error") {
          return <FullScreenNotice notice={{ kind: "error", message: "error.load", onRetry: me.reload }} lang={lang} onBack={() => router.push("/owner")} />;
        }
        if (phase === "code") {
          return (
            <CodeEntry
              lang={lang}
              demoCode={demoCode}
              info={auth.status === "ok" && auth.auth.otpMode === "email" ? "settings.codeToNew" : null}
              onVerify={verify}
              onResend={resend}
            />
          );
        }
        return (
          <>
            <h1 className="text-2xl font-bold">{t("settings.title", lang)}</h1>
            {banner ? <Banner>{t(banner, lang)}</Banner> : null}
            {business?.isTrial ? <Banner>{t("settings.trialNote", lang)}</Banner> : null}
            {business?.isTrial ? null : (
              <>
            <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold">{t("auth.email", lang)}</h2>
            {business?.ownerEmail ? <p className="text-base">{t("settings.emailNow", lang, { email: business.ownerEmail })}</p> : null}
            <Field
              id="newEmail"
              label={t("settings.newEmail", lang)}
              error={emailError ? t(emailError, lang) : null}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
            <BigButton label={t("settings.sendCode", lang)} disabled={busy} onClick={() => void sendCode()} />
            </section>
              </>
            )}
            <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold">{t("signup.plan", lang)}</h2>
            {chosenPlan ? <PlanPicker lang={lang} value={chosenPlan} onChange={setPlan} /> : null}
            <BigButton label={t("settings.planSave", lang)} disabled={busy || chosenPlan === null || chosenPlan === currentPlan} onClick={() => void savePlan()} />
            {planError ? <p role="alert" className="text-base text-red-600">{t(planError, lang)}</p> : null}
            </section>
            <BigButton label={t("auth.logout", lang)} onClick={() => void logout()} />
            {business?.isTrial ? null : (
              <>
            <section className="flex flex-col gap-4 rounded-2xl border border-red-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold">{t("settings.deleteTitle", lang)}</h2>
            {business ? <p className="text-base">{t("settings.deleteBody", lang, { name: business.name })}</p> : null}
            <input
              aria-label={t("settings.deleteTitle", lang)}
              className="min-h-12 w-full rounded-lg border border-slate-300 px-4 text-base focus:outline-none focus:ring-2 focus:ring-teal-700"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              data-testid="delete-confirm"
            />
            <button
              type="button"
              disabled={busy || !business || confirmName !== business.name}
              onClick={() => void deleteBusiness()}
              className="min-h-12 w-full rounded-lg bg-red-600 px-4 py-3 text-left text-base font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("settings.deleteButton", lang)}
            </button>
            {deleteError ? <p role="alert" className="text-base text-red-600">{t(deleteError, lang)}</p> : null}
            </section>
              </>
            )}
          </>
        );
      }}
    </PageShell>
  );
}
