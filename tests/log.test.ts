import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../src/app/api/log/route";

// POST /api/log (spec 2.9 log row, 2.10, AD-10).
function post(body: unknown) {
  return POST(
    new Request("http://localhost/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function captureStdout() {
  const lines: string[] = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  return lines;
}

afterEach(() => vi.restoreAllMocks());

describe("POST /api/log", () => {
  it("copies client events to stdout with source client and returns ok", async () => {
    const lines = captureStdout();
    const res = await post({
      events: [
        { event: "unsupported_browser", t: 12.5, data: { missing: ["stt"] } },
        { event: "insecure_context", t: 20, data: { origin: "http://192.168.1.5:3000" } },
      ],
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const parsed = lines.map((l) => JSON.parse(l));
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({ level: "warn", event: "unsupported_browser", missing: ["stt"], t: 12.5, source: "client" });
    expect(parsed[1]).toMatchObject({ level: "warn", event: "insecure_context", origin: "http://192.168.1.5:3000", source: "client" });
    expect(typeof parsed[0].ts).toBe("string");
  });

  it("rejects more than 50 events and logs nothing", async () => {
    const lines = captureStdout();
    const events = Array.from({ length: 51 }, (_, i) => ({ event: "turn_end", t: i, data: {} }));
    const res = await post({ events });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("bad_request");
    expect(lines).toHaveLength(0);
  });

  it("rejects a malformed event or body and logs nothing", async () => {
    const lines = captureStdout();
    const bad = await post({ events: [{ event: "turn_end", t: 1, data: {} }, { event: "turn_end", t: "x", data: {} }] });
    expect(bad.status).toBe(400);
    const notJson = await post("{");
    expect(notJson.status).toBe(400);
    expect(lines).toHaveLength(0);
  });
});
