import "server-only";

// JSON lines on stdout (spec 2.10). Never pass keys, audio or transcript text (D-24).
export type LogLevel = "info" | "warn" | "error";

export function log(level: LogLevel, event: string, data: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...data });
  process.stdout.write(line + "\n");
}
