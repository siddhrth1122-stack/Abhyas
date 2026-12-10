"use client";

import { wordingFor, type Wording } from "../businessTypes";
import type { BusinessType } from "../types";
import { useMe } from "./authApi";

// WP-W (architecture R2-23.2): the business in context for screens that word copy by business type. One GET /api/me
// per page load (with `biz` on the demo path). Until it answers, `status` is "loading" and `wording` is "hotel"
// (round-1 text); pages keep their own loading state so no wrong wording is shown.
export type BusinessState = {
  status: "loading" | "ok" | "error";
  type: BusinessType | null;
  customTypeName: string | null;
  wording: Wording;
};

export function useBusiness(): BusinessState {
  const me = useMe();
  if (me.status === "ok") {
    const { type, customTypeName } = me.me.business;
    return { status: "ok", type, customTypeName, wording: wordingFor(type) };
  }
  return { status: me.status === "loading" ? "loading" : "error", type: null, customTypeName: null, wording: "hotel" };
}
