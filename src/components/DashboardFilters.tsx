import { t } from "@/lib/copy";
import type { Lang, Text3 } from "@/lib/types";

export type DashboardFilterValues = { staffId: string; situationId: string; from: string; to: string };

// Native selects and date inputs; empty string means All / no limit (design.md R2-6).
export function DashboardFilters({
  lang,
  value,
  staff,
  situations,
  dateOrderError,
  onChange,
}: {
  lang: Lang;
  value: DashboardFilterValues;
  staff: { id: string; name: string }[];
  situations: { id: string; title: Text3 }[];
  dateOrderError: boolean;
  onChange: (next: DashboardFilterValues) => void;
}) {
  const field = "min-h-12 rounded-md border border-ink-3 bg-surface px-3 py-2 text-body";
  const set = (patch: Partial<DashboardFilterValues>) => onChange({ ...value, ...patch });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-body">
          {t("dash.staff", lang)}
          <select className={field} value={value.staffId} onChange={(e) => set({ staffId: e.target.value })}>
            <option value="">{t("dash.all", lang)}</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-body">
          {t("dash.situation", lang)}
          <select className={field} value={value.situationId} onChange={(e) => set({ situationId: e.target.value })}>
            <option value="">{t("dash.all", lang)}</option>
            {situations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title[lang]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 text-body">
          {t("dash.from", lang)}
          <input type="date" className={field} value={value.from} onChange={(e) => set({ from: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-body">
          {t("dash.to", lang)}
          <input type="date" className={field} value={value.to} onChange={(e) => set({ to: e.target.value })} />
        </label>
      </div>
      {dateOrderError ? (
        <p role="alert" className="text-body text-danger">
          {t("dash.dateOrder", lang)}
        </p>
      ) : null}
    </div>
  );
}
