import { callApi, onDemoPath, pageUrl, type Me } from "./authApi";

// Which staff member a staff screen (S3, S4, S5 to S7) is for (architecture R2-21, design.md S3 and S4 changes).
// Demo path and Staff mode: `?staff=` holds the id, checked against GET /api/staff. A signed-in staff member has no
// `staff=`: the id comes from the session (GET /api/me), and A7 comes first while consent is missing (AC-13).
export type StaffRef = { id: string; name: string; context: "demo" | "staffMode" | "staff" };

export type StaffResolve =
  | { status: "ok"; staff: StaffRef }
  | { status: "invalid" }
  | { status: "error" }
  | { status: "redirect"; to: string };

export async function resolveStaff(staffParam: string | null): Promise<StaffResolve> {
  if (staffParam !== null) {
    const list = await callApi<{ staff: { id: string; name: string }[] }>("GET", "/api/staff");
    if (list.ok && list.data) {
      const found = list.data.staff.find((s) => s.id === staffParam);
      if (!found) return { status: "invalid" };
      return { status: "ok", staff: { id: found.id, name: found.name, context: onDemoPath() ? "demo" : "staffMode" } };
    }
    if (list.status === 401) return { status: "redirect", to: "/login?ended=1" };
    if (list.status !== 403) return { status: "error" };
    // 403: a signed-in staff member opened a link with `staff=`; the session decides who they are.
  }
  const me = await callApi<Me>("GET", "/api/me");
  if (me.status === 401) return { status: "redirect", to: "/login?ended=1" };
  if (!me.ok || !me.data) return me.status === 0 || me.status >= 500 ? { status: "error" } : { status: "invalid" };
  if (me.data.context !== "staff" || !me.data.user) return { status: "invalid" };
  if (me.data.consentRequired) return { status: "redirect", to: "/consent" };
  return { status: "ok", staff: { id: me.data.user.id, name: me.data.user.name, context: "staff" } };
}

// Where "Peeche" of S3 goes, and the home of the result screen (design.md DD-2, DD-3): D1 or S2 on the demo path, M1 in
// Staff mode. A signed-in staff member has neither.
export function staffHome(staff: StaffRef): string {
  if (staff.context === "demo") return pageUrl("/demo");
  if (staff.context === "staffMode") return "/staff-mode";
  return pageUrl("/staff/language");
}

// URL of a staff screen: `staff=` only when the page has it (demo path, Staff mode).
export function staffUrl(path: string, staffParam: string | null, query: Record<string, string | null | undefined> = {}): string {
  return pageUrl(path, { staff: staffParam, ...query });
}
