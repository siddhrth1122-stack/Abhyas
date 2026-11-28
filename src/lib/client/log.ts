// Sends client events to POST /api/log (spec 2.9, 2.10). Each event carries `t` (performance.now in ms).
// Failures are ignored: logging never changes what the user sees.

export function logEvent(event: string, data: Record<string, unknown> = {}): void {
  const body = JSON.stringify({ events: [{ event, t: performance.now(), data }] });
  try {
    void fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignored.
  }
}
