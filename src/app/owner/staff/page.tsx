"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Banner } from "@/components/Banner";
import { BigButton } from "@/components/BigButton";
import { Field } from "@/components/Field";
import { FullScreenNotice } from "@/components/FullScreenNotice";
import { PageShell } from "@/components/PageShell";
import { PhoneField } from "@/components/PhoneField";
import { ROLES_BY_TYPE, ROLE_LABELS } from "@/lib/businessTypes";
import { callApi, useMe } from "@/lib/client/authApi";
import { t, type CopyKey } from "@/lib/copy";
import type { RoleKey } from "@/lib/types";
import { emailField, phoneField } from "@/lib/validation";

type StaffRow = { id: string; name: string; roleKey: RoleKey; phone: string; hasEmail: boolean };
type Load = { status: "loading" } | { status: "error" } | { status: "ok"; staff: StaffRow[] };

// O4 Staff list, add, remove (design.md R2-1; spec 5.4, AC-11). Owner only.
export default function StaffListPage() {
  const router = useRouter();
  const me = useMe();
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ key: "staffm.added" | "staffm.removed"; name: string } | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [roleKey, setRoleKey] = useState<RoleKey | null>(null);
  const [errors, setErrors] = useState<{ name?: CopyKey; phone?: CopyKey; email?: CopyKey }>({});
  const [formError, setFormError] = useState<CopyKey | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchStaff = useCallback(() => {
    setLoad({ status: "loading" });
    void callApi<{ staff: StaffRow[] }>("GET", "/api/staff").then((r) => {
      if (r.status === 401) router.replace("/login?ended=1");
      else if (r.status === 403) router.replace("/owner");
      else setLoad(r.ok && r.data ? { status: "ok", staff: r.data.staff } : { status: "error" });
    });
  }, [router]);
  useEffect(fetchStaff, [fetchStaff]);

  useEffect(() => {
    if (me.status === "ok" && (me.me.context !== "owner" || me.me.business.isDemo)) router.replace("/owner");
  }, [me, router]);

  const roles = me.status === "ok" ? ROLES_BY_TYPE[me.me.business.type] : [];
  const selectedRole = roleKey ?? roles[0] ?? null;

  async function add() {
    const next: typeof errors = {};
    if (name.trim() === "") next.name = "signup.required";
    if (!phoneField.safeParse(phone).success) next.phone = "auth.phoneInvalid";
    const trimmed = email.trim();
    if (trimmed !== "" && !emailField.safeParse(trimmed).success) next.email = "auth.emailInvalid";
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0 || selectedRole === null) return;
    setBusy(true);
    const r = await callApi("POST", "/api/staff", {
      name: name.trim(),
      phone,
      email: trimmed === "" ? null : trimmed.toLowerCase(),
      roleKey: selectedRole,
    });
    setBusy(false);
    if (r.ok) {
      setBanner({ key: "staffm.added", name: name.trim() });
      setName("");
      setPhone("");
      setEmail("");
      fetchStaff();
    } else if (r.code === "phone_in_use") setErrors({ phone: "auth.phoneInUse" });
    else if (r.status === 401) router.replace("/login?ended=1");
    else setFormError("error.generic");
  }

  async function remove(row: StaffRow) {
    const r = await callApi("DELETE", `/api/staff/${encodeURIComponent(row.id)}`);
    setConfirmId(null);
    if (r.ok) {
      setBanner({ key: "staffm.removed", name: row.name });
      fetchStaff();
    } else if (r.status === 401) router.replace("/login?ended=1");
    else setFormError("error.generic");
  }

  return (
    <PageShell back={{ href: "/owner" }} ownerNav>
      {(lang) => (
        <>
          <h1 className="serif text-title">{t("staffm.title", lang)}</h1>
          {banner ? <Banner>{t(banner.key, lang, { name: banner.name })}</Banner> : null}
          {load.status === "loading" ? <p className="text-body">{t("common.loading", lang)}</p> : null}
          {load.status === "ok" && load.staff.length === 0 ? <p className="text-body">{t("staffm.empty", lang)}</p> : null}
          {load.status === "ok" ? (
            <ul className="rule-list">
              {load.staff.map((s) => (
                <li key={s.id} className="flex flex-col gap-2 border-b border-rule py-3 text-body">
                  <div className="flex items-start gap-3">
                    <span aria-hidden="true" className="serif flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-tint text-heading font-semibold text-primary">
                      {s.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <span className="font-semibold">{s.name}</span>
                        <span className="shrink-0 text-small text-ink-2">{ROLE_LABELS[s.roleKey][lang]}</span>
                      </div>
                      <span className="text-small text-ink-2">+91 {s.phone}</span>
                      {!s.hasEmail ? <span className="text-small text-ink-2">{t("staffm.noEmail", lang)}</span> : null}
                    </div>
                  </div>
                  {confirmId === s.id ? (
                    <div className="flex flex-col gap-2 rounded-xl bg-warn-bg p-4">
                      <p>{t("staffm.removeConfirm", lang, { name: s.name })}</p>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void remove(s)} className="min-h-12 rounded-full bg-primary px-6 text-body font-semibold text-white hover:bg-primary-dark">
                          {t("common.yes", lang)}
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className="min-h-12 rounded-full border-2 border-primary px-6 text-body font-semibold text-primary hover:bg-primary-tint">
                          {t("common.no", lang)}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmId(s.id)} className="min-h-12 self-end px-2 text-body font-semibold text-danger underline">
                      {t("staffm.remove", lang)}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
          {load.status === "error" ? (
            <FullScreenNotice notice={{ kind: "error", message: "error.load", onRetry: fetchStaff }} lang={lang} onBack={() => router.push("/owner")} />
          ) : null}
          <h2 className="serif border-t-2 border-rule-dark pt-4 text-heading font-semibold">{t("staffm.addTitle", lang)}</h2>
          <Field
            id="staffName"
            label={t("staffm.name", lang)}
            error={errors.name ? t(errors.name, lang) : null}
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
          />
          <PhoneField id="staffPhone" lang={lang} value={phone} onChange={setPhone} error={errors.phone ? t(errors.phone, lang) : null} />
          <Field
            id="staffEmail"
            label={t("staffm.emailOptional", lang)}
            hint={t("staffm.emailHint", lang)}
            error={errors.email ? t(errors.email, lang) : null}
            type="email"
            inputMode="email"
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="flex flex-col gap-2" role="group" aria-labelledby="role-label">
            <span id="role-label" className="text-body font-semibold">
              {t("staffm.role", lang)}
            </span>
            <div className="rule-list">
            {roles.map((rk) => (
              <BigButton row key={rk} label={ROLE_LABELS[rk][lang]} checked={selectedRole === rk} onClick={() => setRoleKey(rk)} />
            ))}
            </div>
          </div>
          <BigButton label={t("staffm.add", lang)} disabled={busy || selectedRole === null} onClick={() => void add()} />
          {busy ? <p className="text-body">{t("common.loading", lang)}</p> : null}
          {formError ? <p role="alert" className="text-body text-danger">{t(formError, lang)}</p> : null}
        </>
      )}
    </PageShell>
  );
}
