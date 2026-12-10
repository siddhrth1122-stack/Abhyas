import { describe, expect, it } from "vitest";
import { whatsappUrl } from "../src/components/WhatsAppButton";
import { t } from "../src/lib/copy";

// AC-46: `https://wa.me/91<phone>?text=` followed by the URL-encoded wa.remind with the staff name and app link.
describe("WhatsApp reminder link (AC-46)", () => {
  it("opens wa.me/91<phone> with the encoded message in each UI language", () => {
    const prefix = "https://wa.me/919876543210?text=";
    for (const lang of ["hinglish", "hi", "en"] as const) {
      const url = whatsappUrl("9876543210", "Ravi & Co", lang, "https://abhyaas-sidprak.vercel.app");
      expect(url.startsWith(prefix)).toBe(true);
      const text = decodeURIComponent(url.slice(prefix.length));
      expect(text).toBe(t("wa.remind", lang, { name: "Ravi & Co", link: "https://abhyaas-sidprak.vercel.app/" }));
      expect(text).toContain("Ravi & Co");
      expect(text).toContain("https://abhyaas-sidprak.vercel.app/");
      expect(url.slice(prefix.length)).not.toMatch(/[ &]/);
    }
  });
});
