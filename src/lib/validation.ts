import { z } from "zod";
import { BUSINESS_TYPES, PLAN_KEYS, ROLE_KEYS } from "./businessTypes";
import type { BusinessType, PlanKey, RoleKey } from "./types";

// Shared zod field schemas (architecture R2-9.2, spec S-6). Client-safe.

// design.md consent.version; shared by client and server (architecture R2-7.3, spec OQ-35).
export const PRIVACY_NOTICE_VERSION = "1";

export const phoneField = z.string().regex(/^[6-9][0-9]{9}$/); // spec 5.3, stored without +91 (IR2-5)
export const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email());
export const pinField = z.string().regex(/^[0-9]{4}$/);
export const codeField = z.string().regex(/^[0-9]{6}$/);
export const istDateField = z.string().regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/).refine((s) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}, "Invalid date.");
export const typeKeyField = z.enum(BUSINESS_TYPES as [BusinessType, ...BusinessType[]]);
export const roleKeyField = z.enum(ROLE_KEYS as [RoleKey, ...RoleKey[]]);
export const planKeyField = z.enum(PLAN_KEYS as [PlanKey, ...PlanKey[]]);
export const customerLangField = z.enum(["ta", "te", "mr", "bn", "kn", "pa", "gu", "ml", "od"]);
