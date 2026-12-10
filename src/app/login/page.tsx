"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { CodeEntry, type ResendOutcome, type VerifyOutcome } from "@/components/CodeEntry";
import { PageShell } from "@/components/PageShell";
import { PhoneField } from "@/components/PhoneField";
import { sendErrorKey, verifyErrorKey } from "@/lib/client/authErrors";
import { callApi, useAuthConfig } from "@/lib/client/authApi";
import { t, type CopyKey } from "@/lib/copy";
import { phoneField } from "@/lib/validation";

type StartBody = { ok: true; demoCode?: string };

// A5 Log in and A3 Code entry as phases of one page (design.md R2-1, architecture AD-R2-21, AD-R2-22).
function LoginPage() {
  const router = useRouter();
  const ended = useSearchParams().get("ended") === "1";
  const auth = useAuthConfig();
  const [phase, setPhase] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<CopyKey | null>(null);
  const [formError, setFormError] = useState<CopyKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);

  async function start() {
    const ok = phoneField.safeParse(phone).success;
    setPhoneError(ok ? null : "auth.phoneInvalid");
    setFormError(null);
    if (!ok) return;
    setBusy(true);
    const r = await callApi<StartBody>("POST", "/api/auth/login/start", { phone });
    setBusy(false);
    if (r.ok) {
      setDemoCode(r.data?.demoCode ?? null);
      setPhase("code");
      return;
    }
    // AC-66: in demo OTP mode a number that cannot log in stays here with the UI copy, not the server text.
    if (r.code === "demo_cannot_login") setPhoneError("auth.demoCannotLogin");
    else if (r.code === "bad_request") setPhoneError("auth.phoneInvalid");
    else setFormError(sendErrorKey(r.code));
  }

  async function verify(code: string): Promise<VerifyOutcome> {
    const r = await callApi<{ role: "owner" | "staff"; consentRequired: boolean }>("POST", "/api/auth/login/verify", { phone, code });
    if (r.ok && r.data) {
      if (r.data.role === "owner") router.replace("/owner");
      else router.replace(r.data.consentRequired ? "/consent" : "/staff/language");
      return { ok: true };
    }
    return { ok: false, key: verifyErrorKey(r.code), lock: r.code === "otp_locked" };
  }

  async function resend(): Promise<ResendOutcome> {
    const r = await callApi<StartBody>("POST", "/api/auth/login/resend", { phone });
    if (r.ok) return { ok: true, demoCode: r.data?.demoCode };
    return { ok: false, key: sendErrorKey(r.code) };
  }

  return (
    <PageShell back={phase === "phone" ? { href: "/" } : { onClick: () => setPhase("phone") }}>
      {(lang) => {
        if (auth.status === "ok" && !auth.auth.signIn) {
          return (
            <>
              <Banner>{t("auth.signinOff", lang)}</Banner>
              <BigButton label={t("auth.toDemo", lang)} onClick={() => router.push("/")} />
            </>
          );
        }
        if (phase === "code") {
          return (
            <CodeEntry
              lang={lang}
              demoCode={demoCode}
              // OQ-31: the one generic message in email mode; the email is never shown or typed.
              info={auth.status === "ok" && auth.auth.otpMode === "email" ? "auth.loginSent" : null}
              onVerify={verify}
              onResend={resend}
            />
          );
        }
        return (
          <>
            {ended ? <Banner>{t("auth.sessionEnded", lang)}</Banner> : null}
            <h1 className="text-2xl font-semibold">{t("start.login", lang)}</h1>
            <PhoneField lang={lang} value={phone} onChange={setPhone} error={phoneError ? t(phoneError, lang) : null} />
            <BigButton label={t("auth.continue", lang)} disabled={busy} onClick={() => void start()} />
            {busy ? <p className="text-base">{t("common.loading", lang)}</p> : null}
            {formError ? <p role="alert" className="text-base text-red-600">{t(formError, lang)}</p> : null}
          </>
        );
      }}
    </PageShell>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginPage />
    </Suspense>
  );
}
