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
  const th = "border-b border-slate-300 px-3 py-2 text-left font-semibold";
  const td = "border-b border-slate-200 px-3 py-2";
  return (
    <div className="w-full overflow-x-auto">
      <table className="min-w-full text-base" data-testid="dashboard-table">
        <thead>
          <tr>
            <th className={th}>{t("dash.staff", lang)}</th>
            <th className={th}>{t("dash.situation", lang)}</th>
            <th className={th}>{t("dash.best", lang)}</th>
            <th className={th}>{t("dash.passed", lang)}</th>
            <th className={th}>{t("dash.attempts", lang)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.staffId}-${r.situationId}`}>
              <td className={td}>{r.staffName}</td>
              <td className={td}>{r.situationTitle[lang]}</td>
              <td className={td}>{r.bestScore}</td>
              <td className={td}>{t(r.passed ? "common.yes" : "common.no", lang)}</td>
              <td className={td}>{r.attempts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
