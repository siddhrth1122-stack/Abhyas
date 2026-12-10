/// <reference types="vite/client" />
import type { PermissionRow } from "../../src/lib/server/auth/context";

// Registry of every API route (architecture R2-20), split into one file per work package,
// tests/helpers/routes/<wp>.ts, each exporting `routes: RouteEntry[]` (assumptions.md D-7). Collected here by glob,
// so parallel packages never edit the same file.

export type SampleRequest = {
  query?: Record<string, string>;
  body?: unknown;
  params?: Record<string, string>;
};

export type RouteEntry = {
  file: string; // route file relative to the repo root, e.g. "src/app/api/staff/[id]/route.ts"
  method: "GET" | "POST" | "PATCH" | "DELETE";
  contexts: PermissionRow | "none"; // the R2-7.6 row, or "none" for routes without a business context
  valid: SampleRequest; // a valid request in the Hotel demo business or business A
  invalid: SampleRequest | null; // a request that must give 400 bad_request; null when the route takes no input
  ids?: string[]; // business ids used by `valid` (AC-15)
  paid?: "speech" | "ai";
};

const modules = import.meta.glob<{ routes: RouteEntry[] }>("./routes/*.ts", { eager: true });

export const ROUTES: RouteEntry[] = Object.values(modules).flatMap((m) => m.routes);
