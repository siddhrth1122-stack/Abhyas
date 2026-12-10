import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { IST_OFFSET_MS, istDate } from "../../time/ist";
import { getSql, type Sql } from "../db/client";
import { claimJobRun, finishJobRun } from "../db/jobs";
import { cronSecret } from "../env";
import { log } from "../log";
import { runBackup } from "./backup";
import { cleanup } from "./cleanup";
import { resetDemo } from "./demoReset";
import { runReminders } from "./reminders";

// Daily jobs (architecture R2-11, AD-R2-15). Vercel Cron routes /api/cron/<job> and the Docker ticker both call
// runJob(name, now). job_runs makes each job run at most once per IST day, so retries and duplicate calls are harmless.

export type JobName = "demo-reset" | "reminders" | "backup";
export type JobCounts = Record<string, number>;
export type JobOutcome = { ok: true; skipped?: "already_ran"; counts: JobCounts };

const JOBS: Record<JobName, (now: Date, sql: Sql) => Promise<JobCounts>> = {
  // The daily cleanup is the last step of the demo-reset job (AD-R2-20).
  "demo-reset": async (now, sql) => ({ ...(await resetDemo(now, sql)), ...(await cleanup(now, sql)) }),
  reminders: runReminders,
  backup: runBackup,
};

// Runs the job unless it already ran (or is running) today in IST. On failure the run is marked `failed` (it can be
// retried the same day) and the error is thrown again.
export async function runJob(name: JobName, now: Date): Promise<JobOutcome> {
  const sql = await getSql();
  const runKey = istDate(now);
  if (!(await claimJobRun(sql, name, runKey, now))) return { ok: true, skipped: "already_ran", counts: {} };
  try {
    const counts = await JOBS[name](now, sql);
    await finishJobRun(sql, name, runKey, "ok", counts, now);
    log("info", "job_run", { job: name, status: "ok", counts });
    return { ok: true, counts };
  } catch (err) {
    log("error", "job_run", { job: name, status: "failed", counts: {} });
    await finishJobRun(sql, name, runKey, "failed", {}, now).catch(() => undefined);
    throw err;
  }
}

// Cron routes (R2-8.3): `Authorization: Bearer <CRON_SECRET>`; false when CRON_SECRET is empty or the header does not
// match. Compared in constant time over SHA-256 digests, so the lengths do not leak either. Header format from
// https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs (checked 10 December 2026).
export function cronAuthorized(request: Request): boolean {
  const secret = cronSecret();
  if (secret === "") return false;
  const got = createHash("sha256").update(request.headers.get("authorization") ?? "").digest();
  const want = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(got, want);
}

// Docker ticker (R2-11): called every 60 seconds when VERCEL is unset. Runs the demo reset once the IST time is at
// or after 03:00 and the reminders at or after 10:00; runJob skips a job that already ran today. The backup is not
// scheduled in Docker (spec 5.10).
export async function tick(now: Date): Promise<void> {
  const minutes = Math.floor(((now.getTime() + IST_OFFSET_MS) % 86_400_000) / 60_000);
  if (minutes >= 3 * 60) await runJob("demo-reset", now);
  if (minutes >= 10 * 60) await runJob("reminders", now);
}
