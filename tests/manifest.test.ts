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

  // Spec OQ-28, architecture R2-13.2: Digital Asset Links for the Android app (full screen, no URL bar).
  it("serves assetlinks.json for in.abhyaas.app with a SHA-256 fingerprint", () => {
    const links = JSON.parse(readFileSync(new URL("../public/.well-known/assetlinks.json", import.meta.url), "utf8"));
    expect(links).toHaveLength(1);
    expect(links[0].relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(links[0].target.namespace).toBe("android_app");
    expect(links[0].target.package_name).toBe("in.abhyaas.app");
    expect(links[0].target.sha256_cert_fingerprints).toHaveLength(1);
    expect(links[0].target.sha256_cert_fingerprints[0]).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  });

  // Spec OQ-28, AC-40: the Install link is shown only when the signed APK is committed.
  it("has public/abhyaas.apk (a signed zip) whenever APK_AVAILABLE is true", async () => {
    const { APK_AVAILABLE } = await import("@/lib/apk");
    const apk = new URL("../public/abhyaas.apk", import.meta.url);
    if (APK_AVAILABLE) {
      expect(existsSync(apk)).toBe(true);
      expect(readFileSync(apk).subarray(0, 2).toString("ascii")).toBe("PK");
    } else {
      expect(APK_AVAILABLE).toBe(false);
    }
  });
});
