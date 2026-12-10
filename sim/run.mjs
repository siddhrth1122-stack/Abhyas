// `npm run test:sim` launcher (AC-61, architecture R2-20, AD-R2-18).
// Uses DATABASE_URL if it is set. Otherwise starts an in-memory PGlite socket server on a free port, so every run
// starts with an empty database, and points DATABASE_URL at it for the app that Playwright starts.
// pglite-socket API (README "Usage" and "PGLiteSocketServer", @electric-sql/pglite-socket 0.3.3):
// `new PGLiteSocketServer({ db, port: 0, host, maxConnections })`, `await server.start()`, `await server.stop()`;
// port 0 lets the OS pick a free port; `maxConnections` above 1 enables its multiplexer (default 1). The README says
// PGlite has one connection, so the pool of the app (up to 10 clients) needs the multiplexer.
// Docs: https://github.com/electric-sql/pglite/tree/main/packages/pglite-socket

import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let stop = async () => {};

if ((process.env.DATABASE_URL ?? "").trim() === "") {
  const { PGlite } = await import("@electric-sql/pglite");
  const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket");
  const db = await PGlite.create();
  // QA2 M-2: on an empty database the Docker minute ticker (src/instrumentation.ts) runs the daily demo reset about
  // 60 seconds after the app starts (any time after 03:00 IST), which deletes the demo attempts a running test has
  // just counted. So apply the app's first migration here and record today's demo-reset as done; runJob then skips
  // it (claimJobRun, src/lib/server/db/jobs.ts). The app applies any later migrations and seeds the demo as usual.
  const m0001 = await import("../src/lib/server/db/migrations/0001_init.ts");
  const { istDate } = await import("../src/lib/time/ist.ts");
  const at = new Date();
  await db.exec("create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null)");
  await db.exec(m0001.sql);
  await db.query("insert into schema_migrations (version, applied_at) values ($1, $2)", [m0001.version, at]);
  await db.query("insert into job_runs (job, run_key, started_at, finished_at, status, details) values ('demo-reset', $1, $2, $2, 'ok', null)", [istDate(at), at]);
  const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  const port = Number(server.getServerConn().split(":").pop()); // "host:port"; the port is set once started
  process.env.DATABASE_URL = `postgres://postgres:postgres@127.0.0.1:${port}/postgres`;
  stop = async () => {
    await server.stop();
    await db.close();
  };
}

// Keyless run: no provider keys, whatever a local .env holds.
for (const k of ["WISPR_API_KEY", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "SARVAM_API_KEY", "ELEVENLABS_API_KEY"]) process.env[k] = "";

const cli = require.resolve("@playwright/test/cli");
const child = spawn(process.execPath, [cli, "test", "--trace", "off", ...process.argv.slice(2)], { stdio: "inherit", env: process.env });
const code = await new Promise((resolve) => child.on("exit", (c, s) => resolve(c ?? (s ? 1 : 0))));
await stop();
process.exit(code);
