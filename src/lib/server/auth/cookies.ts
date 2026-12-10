import "server-only";
import { randomBytes } from "node:crypto";
import { isVercel } from "../env";
import { SESSION_COOKIE } from "./context";

// Session and signup cookies (architecture R2-7.3, R2-7.4, spec 5.3, AC-9).

export const SIGNUP_COOKIE = "abhyaas_signup";
const SESSION_MAX_AGE = 2_592_000; // 30 days
const SIGNUP_MAX_AGE = 1_800; // 30 minutes (AD-R2-11)

// 32 random bytes as base64url (AD-R2-5). Only its SHA-256 hash is stored.
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

// https by URL protocol or x-forwarded-proto, and always on Vercel (R2-7.4).
export function isHttps(request: Request): boolean {
  if (isVercel()) return true;
  if (new URL(request.url).protocol === "https:") return true;
  const proto = (request.headers.get("x-forwarded-proto") ?? "").split(",")[0].trim().toLowerCase();
  return proto === "https";
}

function cookie(request: Request, name: string, value: string, path: string, maxAge: number): string {
  const parts = [`${name}=${value}`, "HttpOnly", "SameSite=Lax", `Path=${path}`, `Max-Age=${maxAge}`];
  if (isHttps(request)) parts.push("Secure");
  return parts.join("; ");
}

export function sessionCookie(request: Request, token: string): string {
  return cookie(request, SESSION_COOKIE, token, "/", SESSION_MAX_AGE);
}

export function clearSessionCookie(request: Request): string {
  return cookie(request, SESSION_COOKIE, "", "/", 0);
}

export function signupCookie(request: Request, token: string): string {
  return cookie(request, SIGNUP_COOKIE, token, "/api/auth/signup", SIGNUP_MAX_AGE);
}

export function clearSignupCookie(request: Request): string {
  return cookie(request, SIGNUP_COOKIE, "", "/api/auth/signup", 0);
}

// A JSON response with one or more Set-Cookie headers.
export function jsonWithCookies(body: unknown, cookies: string[], status = 200): Response {
  const headers = new Headers({ "content-type": "application/json" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify(body), { status, headers });
}
