import { afterEach, describe, expect, it, vi } from "vitest";
import { createAnthropicLlm } from "../src/lib/server/providers/llm/anthropic";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Anthropic adapter HTTP error log", () => {
  it("logs status and error type but not the error message text", async () => {
    const message = "secret detail about the request XYZZY";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: { type: "invalid_request_error", message } }), { status: 400 })),
    );
    const lines: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
      lines.push(String(chunk));
      return true;
    });
    const llm = createAnthropicLlm({ apiKey: "test-key", model: "test-model" });
    await expect(
      llm.completeJson({ system: "s", user: "u", schemaName: "out", schema: { type: "object" } } as never, new AbortController().signal),
    ).rejects.toThrow();
    const line = lines.find((l) => l.includes("provider_http_error"));
    expect(line).toBeDefined();
    const logged = JSON.parse(line!);
    expect(logged).toMatchObject({ provider: "anthropic", status: 400, errorType: "invalid_request_error" });
    expect(line).not.toContain("XYZZY");
    expect(line).not.toContain("secret detail");
  });
});
