import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

// AC-38 desktop part (spec 5.6, arch R2-13.1): the manifest has the installable-web-app fields.
describe("web app manifest", () => {
  const m = manifest();

  it("has the spec 5.6 fields", () => {
    expect(m.name).toBe("Abhyaas");
    expect(m.short_name).toBe("Abhyaas");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.background_color).toBe("#ffffff");
    expect(m.theme_color).toBe("#0f766e"); // spec OQ-58
  });

  it("lists 192 and 512 px PNG icons that exist with those sizes", () => {
    const icons = m.icons ?? [];
    for (const size of [192, 512]) {
      const icon = icons.find((i) => i.sizes === `${size}x${size}` && (i.purpose ?? "any") === "any");
      expect(icon, `icon ${size}`).toBeDefined();
      expect(icon!.type).toBe("image/png");
      const png = readFileSync(new URL(`../public${icon!.src}`, import.meta.url));
      expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(size);
      expect(png.readUInt32BE(20)).toBe(size);
    }
  });

  it("has a service worker file at /sw.js with the push handlers", () => {
    const sw = new URL("../public/sw.js", import.meta.url);
    expect(existsSync(sw)).toBe(true);
    const src = readFileSync(sw, "utf8");
    for (const ev of ["install", "activate", "fetch", "push", "notificationclick"]) {
      expect(src).toContain(`addEventListener("${ev}"`);
    }
  });
});
