import type { Instrumentation } from "next";

// Runs once at server start (spec D-26). Node runtime only.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getConfig } = await import("./lib/server/config");
  const { log } = await import("./lib/server/log");
  const config = getConfig();
  log("info", "server_start", {
    mode: config.mode,
    stt: config.stt.provider,
    tts: config.tts.provider,
    llm: config.llm.provider,
    storage: config.storage,
  });
  // Migrate and seed (architecture R2-5.1, R2-5.2). Not awaited: the first data access also waits for the schema.
  // If the database is not reachable, retry every 2 seconds for up to 60 seconds.
  const { rawSql } = await import("./lib/server/db/client");
  const { ensureSchema } = await import("./lib/server/db/migrate");
  const { seedDemoIfMissing } = await import("./lib/server/db/seed");
  const startDatabase = async () => {
    const deadline = Date.now() + 60_000;
    for (;;) {
      try {
        const sql = rawSql();
        await ensureSchema(sql);
        await seedDemoIfMissing(sql);
        return;
      } catch (err) {
        const code = (err as { code?: unknown } | null)?.code;
        log("error", "db_error", { operation: "start", code: typeof code === "string" ? code : "unknown" });
        if (code === "no_database_url" || Date.now() >= deadline) return;
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
    }
  };
  void startDatabase();
  // Docker ticker (architecture R2-11, AD-R2-15): Vercel uses Vercel Cron instead. Every 60 seconds; runJob runs each
  // job at most once per IST day. Errors are logged by runJob or the db_error line below and retried on the next tick.
  const { isVercel } = await import("./lib/server/env");
  if (!isVercel()) {
    const { tick } = await import("./lib/server/jobs/runJob");
    const { now } = await import("./lib/server/clock");
    const runTick = () => {
      tick(now()).catch((err: unknown) => {
        const code = (err as { code?: unknown } | null)?.code;
        log("error", "db_error", { operation: "job_tick", code: typeof code === "string" ? code : "unknown" });
      });
    };
    setInterval(runTick, 60_000).unref();
  }
  // Sentry (architecture R2-14.2, AD-R2-12): server only, started and imported only when SENTRY_DSN is set.
  const { sentryDsn } = await import("./lib/server/env");
  const { startSentry } = await import("./lib/server/sentryScrub");
  await startSentry(sentryDsn());
}

// Reports route errors to Sentry when it was started (onRequestError, see sentryScrub.ts for the docs used).
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { sentryDsn } = await import("./lib/server/env");
  if (sentryDsn() === "") return;
  const Sentry = await import("@sentry/nextjs");
  await Sentry.captureRequestError(...args);
};
