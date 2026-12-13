import { t } from "@/lib/copy";
import type { Lang, Text3 } from "@/lib/types";

// DashboardTable (spec 3.3 O3, design 1.2 and O3): five columns; scrolls horizontally inside the column if needed.
export type DashboardRow = {
  staffId: string;
  staffName: string;
  situationId: string;
  situationTitle: Text3;
  bestScore: number;
  passed: boolean;
  attempts: number;
};

export function DashboardTable({ rows, lang }: { rows: DashboardRow[]; lang: Lang }) {
  // Wide screens: a plain table (dark rule under the header, light row rules). Phones: the same rows as ruled list rows.
  const th = "border-b-2 border-rule-dark px-3 py-2 text-left font-semibold";
  const td = "border-b border-rule px-3 py-2 max-lg:block max-lg:border-b-0 max-lg:px-0 max-lg:py-0.5";
  const label = "text-small text-ink-2 lg:hidden";
  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full text-body max-lg:block" data-testid="dashboard-table">
        <thead className="max-lg:sr-only">
          <tr>
            <th className={th}>{t("dash.staff", lang)}</th>
            <th className={th}>{t("dash.situation", lang)}</th>
            <th className={th}>{t("dash.best", lang)}</th>
            <th className={th}>{t("dash.passed", lang)}</th>
            <th className={th}>{t("dash.attempts", lang)}</th>
          </tr>
        </thead>
        <tbody className="max-lg:block max-lg:border-t-2 max-lg:border-rule-dark">
          {rows.map((r) => (
            <tr key={`${r.staffId}-${r.situationId}`} className="max-lg:grid max-lg:grid-cols-3 max-lg:gap-x-3 max-lg:border-b max-lg:border-rule max-lg:py-3">
              <td className={`${td} max-lg:col-span-3 max-lg:font-semibold`}>{r.staffName}</td>
              <td className={`${td} max-lg:col-span-3 max-lg:text-ink-2`}>{r.situationTitle[lang]}</td>
              <td className={td}>
                <span className={label}>{t("dash.best", lang)} </span>
                {r.bestScore}
              </td>
              <td className={td}>
                <span className={label}>{t("dash.passed", lang)} </span>
                {t(r.passed ? "common.yes" : "common.no", lang)}
              </td>
              <td className={td}>
                <span className={label}>{t("dash.attempts", lang)} </span>
                {r.attempts}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
