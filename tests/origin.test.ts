import { describe, expect, it } from "vitest";
import { route } from "../src/lib/server/http";

// Origin check of the route wrapper (architecture R2-8.1, QA B-1). The standalone server the Dockerfile runs
// (HOSTNAME=0.0.0.0) builds request.url from its bind address, so the check must use the host the browser used.
const POST = route(() => Response.json({ ok: true }), { context: "none" });

function post(headers: Record<string, string>) {
  return POST(new Request("http://0.0.0.0:3000/api/test", { method: "POST", headers }));
}

describe("Origin check", () => {
  it("accepts a same-site POST when request.url has the standalone bind host 0.0.0.0:3000", async () => {
    const res = await post({ Host: "localhost:3000", Origin: "http://localhost:3000" });
    expect(res.status).toBe(200);
  });

  it("refuses a cross-site Origin", async () => {
    const res = await post({ Host: "localhost:3000", Origin: "http://evil.example" });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: { code: "forbidden", message: "Origin not allowed." } });
  });

  it("accepts a POST without an Origin header", async () => {
    const res = await post({ Host: "localhost:3000" });
    expect(res.status).toBe(200);
  });
});
