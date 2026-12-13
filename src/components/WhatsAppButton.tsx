import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// AC-46: `https://wa.me/91<phone>?text=` plus the URL-encoded `wa.remind` in the owner's UI language.
// `{link}` is the app origin plus "/" (design.md O3 per-staff WhatsApp button).
export function whatsappUrl(phone: string, name: string, lang: Lang, origin: string): string {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(t("wa.remind", lang, { name, link: `${origin}/` }))}`;
}

// The label is fixed English (AC-46, spec OQ-39). Hidden when the staff member has no phone.
export function WhatsAppButton({ phone, name, lang }: { phone: string | null; name: string; lang: Lang }) {
  if (!phone) return null;
  return (
    <a
      href={whatsappUrl(phone, name, lang, typeof window === "undefined" ? "" : window.location.origin)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-12 items-center rounded-full border border-primary px-4 text-small font-medium text-primary"
    >
      Remind on WhatsApp
    </a>
  );
}
