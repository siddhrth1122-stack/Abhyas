import { t } from "@/lib/copy";

// "key not set" label (D-5: same English text in every language).
export function KeyNotSetBadge() {
  return (
    <span className="inline-block shrink-0 rounded bg-slate-100 px-2 py-0.5 text-sm font-medium text-slate-900">
      {t("badge.keyNotSet", "en")}
    </span>
  );
}
