"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { CodeEntry, type ResendOutcome, type VerifyOutcome } from "@/components/CodeEntry";
import { ConsentNotice } from "@/components/ConsentNotice";
import { Field } from "@/components/Field";
import { PageShell } from "@/components/PageShell";
import { PhoneField } from "@/components/PhoneField";
import { PlanPicker } from "@/components/PlanPicker";
import { SHIPPED_TYPES, TYPE_LABELS } from "@/lib/businessTypes";
import { sendErrorKey, verifyErrorKey } from "@/lib/client/authErrors";
import { callApi, useAuthConfig } from "@/lib/client/authApi";
import { t, type CopyKey } from "@/lib/copy";
import type { BusinessType, PlanKey } from "@/lib/types";
import { emailField, phoneField, PRIVACY_NOTICE_VERSION } from "@/lib/validation";

type Phase = "details" | "code" | "business";
type StartBody = { ok: true; demoCode?: string };

// A2 Sign up (phone, email, consent), A3 Code entry and A4 Sign up: business, as phases of one page (design.md R2-1).
export default function SignupPage() {
  const router = useRouter();
  const auth = useAuthConfig();
  const [phase, setPhase] = useState<Phase>("details");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [phoneError, setPhoneError] = useState<CopyKey | null>(null);
  const [emailError, setEmailError] = useState<CopyKey | null>(null);
  const [formError, setFormError] = useState<CopyKey | null>(null);
  const [expired, setExpired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);

  // A4 fields
  const [bizName, setBizName] = useState("");
  const [type, setType] = useState<BusinessType | null>(null);
  const [customName, setCustomName] = useState("");
  const [plan, setPlan] = useState<PlanKey>("lite");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<{ name?: CopyKey; type?: CopyKey; custom?: CopyKey; pin?: CopyKey }>({});

  async function start() {
    const phoneOk = phoneField.safeParse(phone).success;
    const emailOk = emailField.safeParse(email).success;
    setPhoneError(phoneOk ? null : "auth.phoneInvalid");
    setEmailError(emailOk ? null : "auth.emailInvalid");
    setFormError(null);
    if (!phoneOk || !emailOk) return;
    setBusy(true);
    const r = await callApi<StartBody>("POST", "/api/auth/signup/start", {
      phone,
      email: email.trim().toLowerCase(),
      consent: true,
      noticeVersion: PRIVACY_NOTICE_VERSION,
    });
    setBusy(false);
    if (!r.ok) {
      if (r.code === "bad_request") setPhoneError("auth.phoneInvalid");
      else setFormError(sendErrorKey(r.code));
      return;
    }
    setExpired(false);
    setDemoCode(r.data?.demoCode ?? null);
    setPhase("code");
  }

  async function verify(code: string): Promise<VerifyOutcome> {
    const r = await callApi("POST", "/api/auth/signup/verify", { phone, code });
    if (r.ok) {
      setPhase("business");
      return { ok: true };
    }
    // AC-11, OQ-32: the phone-in-use error appears only after the right code; Verify then stays disabled.
    return { ok: false, key: verifyErrorKey(r.code), lock: r.code === "otp_locked" || r.code === "phone_in_use" };
  }

  async function resend(): Promise<ResendOutcome> {
    const r = await callApi<StartBody>("POST", "/api/auth/signup/resend", { phone });
    if (r.ok) return { ok: true, demoCode: r.data?.demoCode };
    return { ok: false, key: sendErrorKey(r.code) };
  }

  async function create() {
    const next: typeof errors = {};
    if (bizName.trim() === "") next.name = "signup.required";
    if (type === null) next.type = "signup.required";
    if (type === "custom" && customName.trim() === "") next.custom = "signup.required";
    if (!/^[0-9]{4}$/.test(pin)) next.pin = "signup.pinInvalid";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0 || type === null) return;
    setBusy(true);
    const r = await callApi("POST", "/api/auth/signup/complete", {
      businessName: bizName.trim(),
      type,
      customTypeName: type === "custom" ? customName.trim() : null,
      plan,
      pin,
    });
    setBusy(false);
    if (r.ok) {
      router.replace("/owner");
      return;
    }
    if (r.status === 401) {
      // The sign-up ticket ran out: start again from the first screen.
      setExpired(true);
      setPhase("details");
      return;
    }
    setFormError(r.code === "phone_in_use" ? "auth.phoneInUse" : "error.generic");
  }

  return (
    <PageShell back={phase === "details" ? { href: "/" } : phase === "code" ? { onClick: () => setPhase("details") } : undefined}>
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
              info={auth.status === "ok" && auth.auth.otpMode === "email" ? "otp.checkSpam" : null}
              onVerify={verify}
              onResend={resend}
            />
          );
        }
        if (phase === "business") {
          return (
            <>
              <h1 className="serif text-title">{t("signup.bizTitle", lang)}</h1>
              <Field
                id="bizName"
                label={t("signup.bizName", lang)}
                error={errors.name ? t(errors.name, lang) : null}
                value={bizName}
                maxLength={80}
                onChange={(e) => setBizName(e.target.value)}
              />
              <div className="flex flex-col gap-2" role="group" aria-labelledby="type-label">
                <span id="type-label" className="text-body font-semibold">
                  {t("signup.type", lang)}
                </span>
                <div className="rule-list">
                  {SHIPPED_TYPES.map((ty) => (
                    <BigButton row key={ty} label={TYPE_LABELS[ty][lang]} checked={type === ty} onClick={() => setType(ty)} />
                  ))}
                </div>
                {errors.type ? <p role="alert" className="text-body text-danger">{t(errors.type, lang)}</p> : null}
              </div>
              {type === "custom" ? (
                <Field
                  id="customName"
                  label={t("signup.customName", lang)}
                  error={errors.custom ? t(errors.custom, lang) : null}
                  value={customName}
                  maxLength={40}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              ) : null}
              <div className="flex flex-col gap-2">
                <span className="text-body font-semibold">{t("signup.plan", lang)}</span>
                <PlanPicker lang={lang} value={plan} onChange={setPlan} />
              </div>
              <Field
                id="pin"
                label={t("signup.pin", lang)}
                hint={t("signup.pinHint", lang)}
                error={errors.pin ? t(errors.pin, lang) : null}
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
              <BigButton label={t("signup.create", lang)} disabled={busy} onClick={() => void create()} />
              {busy ? <p className="text-body">{t("common.loading", lang)}</p> : null}
              {formError ? <p role="alert" className="text-body text-danger">{t(formError, lang)}</p> : null}
            </>
          );
        }
        return (
          <>
            {expired ? <Banner>{t("auth.sessionEnded", lang)}</Banner> : null}
            <h1 className="serif text-title">{t("start.signup", lang)}</h1>
            <PhoneField lang={lang} value={phone} onChange={setPhone} error={phoneError ? t(phoneError, lang) : null} />
            <Field
              id="email"
              label={t("auth.email", lang)}
              hint={t("auth.emailHint", lang)}
              error={emailError ? t(emailError, lang) : null}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <ConsentNotice lang={lang} checked={consent} onChange={setConsent} />
            <BigButton label={t("auth.continue", lang)} disabled={!consent || busy} onClick={() => void start()} />
            {busy ? <p className="text-body">{t("common.loading", lang)}</p> : null}
            {formError ? <p role="alert" className="text-body text-danger">{t(formError, lang)}</p> : null}
          </>
        );
      }}
    </PageShell>
  );
}
