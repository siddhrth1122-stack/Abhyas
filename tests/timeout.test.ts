import { afterEach, describe, expect, it, vi } from "vitest";
import { getConfig, getLlmProvider } from "../src/lib/server/config";
import { TimeoutError, withTimeout } from "../src/lib/server/timeout";

// T14: withTimeout with a fake 9 s promise; AC-3 still passes; config reports an active LLM when set.

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("withTimeout", () => {
  it("rejects a 9 s promise with TimeoutError at 8 s and aborts its signal", async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | null = null;
    const p = withTimeout((s) => {
      signal = s;
      return new Promise<string>((resolve) => setTimeout(() => resolve("late"), 9000));
    }, 8000);
    const settled = p.then(
      (v) => ({ ok: true, v }),
      (e: unknown) => ({ ok: false, e }),
    );
    await vi.advanceTimersByTimeAsync(7999);
    expect(signal!.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const out = await settled;
    expect(out.ok).toBe(false);
    expect((out as { e: unknown }).e).toBeInstanceOf(TimeoutError);
    expect(signal!.aborted).toBe(true);
  });

  it("resolves with the value of a fast promise", async () => {
    await expect(withTimeout(async () => "ok", 8000)).resolves.toBe("ok");
  });
});

describe("config with and without LLM keys", () => {
  function setEnv(vars: Record<string, string>) {
    for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "STORAGE"]) vi.stubEnv(k, "");
    for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  }

  it("AC-3: demo setup reports demo mode, no LLM, and no adapter", () => {
    setEnv({});
    const c = getConfig();
    expect(c.mode).toBe("demo");
    expect(c.stt.provider).toBe("browser");
    expect(c.tts.provider).toBe("browser");
    expect(c.llm.provider).toBe("none");
    expect(c.features.ownerFlow).toBe(false);
    expect(c.storage).toBe("postgres");
    expect(getLlmProvider()).toBeNull();
  });

  it.each([
    ["openai", "OPENAI_API_KEY"],
    ["anthropic", "ANTHROPIC_API_KEY"],
  ])("reports %s active with model and key set, and builds that adapter", (provider, keyVar) => {
    setEnv({ LLM_PROVIDER: provider, LLM_MODEL: "test-model", [keyVar]: "sk-test-not-real" });
    const c = getConfig();
    expect(c.mode).toBe("keyed");
    expect(c.llm).toEqual({ provider, requested: provider, model: "test-model", active: true, reason: null });
    expect(c.features).toMatchObject({ ownerFlow: true, llmGuest: true, llmScoring: true });
    expect(JSON.stringify(c)).not.toContain("sk-test");
    const llm = getLlmProvider();
    expect(llm?.name).toBe(provider);
    expect(llm?.model).toBe("test-model");
  });

  it("has no adapter when LLM_MODEL is empty", () => {
    setEnv({ LLM_PROVIDER: "openai", OPENAI_API_KEY: "sk-test-not-real" });
    expect(getConfig().llm.reason).toBe("LLM_MODEL not set");
    expect(getLlmProvider()).toBeNull();
  });
});
