import "server-only";
import type { Sql } from "./client";

// job_runs (architecture R2-2, R2-11): one row per job and IST date. A job runs at most once per IST day on either
// host; a failed run can be retried the same day, and a run still "running" after 15 minutes counts as dead.

export const STALE_RUN_MS = 15 * 60 * 1000;

// Claims the run for (job, runKey) at `at`. True when this caller may run the job: no row yet, the earlier run
// failed, or it has been "running" for 15 minutes or more. False when it ran (ok) or is running (started less than
// 15 minutes ago). One statement, so two parallel callers cannot both claim it.
export async function claimJobRun(sql: Sql, job: string, runKey: string, at: Date): Promise<boolean> {
  const staleBefore = new Date(at.getTime() - STALE_RUN_MS);
  const rows = await sql.query<{ job: string }>(
    `insert into job_runs (job, run_key, started_at, finished_at, status, details)
     values ($1, $2, $3, null, 'running', null)
     on conflict (job, run_key) do update
       set started_at = excluded.started_at, finished_at = null, status = 'running', details = null
       where job_runs.status = 'failed' or (job_runs.status = 'running' and job_runs.started_at <= $4)
     returning job`,
    [job, runKey, at, staleBefore],
  );
  return rows.length === 1;
}

// Sets the final status (`ok` or `failed`) and the counts (no personal data).
export async function finishJobRun(
  sql: Sql,
  job: string,
  runKey: string,
  status: "ok" | "failed",
  details: Record<string, number>,
  at: Date,
): Promise<void> {
  await sql.query(
    "update job_runs set status = $3, finished_at = $4, details = $5 where job = $1 and run_key = $2",
    [job, runKey, status, at, JSON.stringify(details)],
  );
}
