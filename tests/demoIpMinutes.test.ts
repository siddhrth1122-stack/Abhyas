import { afterEach, describe, expect, it, vi } from "vitest";
import { demoIpMinutes } from "../src/lib/server/rateLimit";

// Spec OQ-66: DEMO_IP_MINUTES raises the per-network demo cap for the venue; the default stays 30.
afterEach(() => vi.unstubAllEnvs());

describe("demoIpMinutes", () => {
  it("defaults to 30 when unset, empty or invalid", () => {
    for (const v of [undefined, "", "abc", "0", "-5", "999999999"]) {
      vi.stubEnv("DEMO_IP_MINUTES", v as string);
      expect(demoIpMinutes()).toBe(30);
    }
  });
  it("uses the variable when it is a sensible number", () => {
    vi.stubEnv("DEMO_IP_MINUTES", "600");
    expect(demoIpMinutes()).toBe(600);
  });
});
