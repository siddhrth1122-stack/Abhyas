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
  // With the vercel-blob adapter, seeding happens only lazily on the first read (D-26).
  if (config.storage !== "file") return;
  const { ensureDb } = await import("./lib/server/db");
  try {
    await ensureDb();
  } catch {
    // storage_error is already logged; the first read seeds lazily.
  }
}
