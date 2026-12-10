import { POST as loginStart } from "../start/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/login/resend: same as login start (architecture R2-8.3, AD-R2-21).
export const POST = loginStart;
