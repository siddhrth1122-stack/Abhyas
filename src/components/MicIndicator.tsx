import { t } from "@/lib/copy";
import type { Lang } from "@/lib/types";

// Mic indicator (spec 3.1, design 1.2): a dot and label, `mic.on` green or `mic.off` grey.
// `on` is true only while the recogniser is running (design 1.3).
export function MicIndicator({ on, lang }: { on: boolean; lang: Lang }) {
  return (
    <div className={`flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-medium ${on ? "text-green-600" : "text-slate-500"}`}>
      <span aria-hidden="true" className={`inline-block h-3 w-3 rounded-full ${on ? "bg-green-600" : "bg-slate-400"}`} />
      <span>{t(on ? "mic.on" : "mic.off", lang)}</span>
    </div>
  );
}
