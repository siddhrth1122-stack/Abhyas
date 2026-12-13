import { t } from "@/lib/copy";

// "key not set" label (D-5: same English text in every language).
export function KeyNotSetBadge() {
  return (
    <span className="inline-block shrink-0 rounded-md bg-warn-bg px-2 py-0.5 text-caption font-medium text-warn">
      {t("badge.keyNotSet", "en")}
    </span>
  );
}
