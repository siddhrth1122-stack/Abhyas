import { WhatsAppButton } from "@/components/WhatsAppButton";
import { t } from "@/lib/copy";
import type { Lang, RoleKey } from "@/lib/types";

export type DashboardStaff = { id: string; name: string; roleKey: RoleKey; phone: string | null; lastPracticeAt: string | null };

// RA-5: day, short month, year in Asia/Kolkata; hi-IN for Hindi, en-IN otherwise.
function dayText(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

// Staff list with each member's last practice date and the WhatsApp reminder button (design.md R2-6, AC-46, AC-48).
export function StaffLastPractice({ staff, lang }: { staff: DashboardStaff[]; lang: Lang }) {
  if (staff.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="serif text-heading font-semibold">{t("dash.staffTitle", lang)}</h2>
      <ul className="rule-list" data-testid="staff-last-practice">
        {staff.map((s) => (
          <li key={s.id} className="flex flex-col gap-1 border-b border-rule py-3">
            <span className="text-body">
              <span className="font-semibold">{s.name}</span>{" "}
              {s.lastPracticeAt
                ? t("dash.lastPractice", lang, { date: dayText(s.lastPracticeAt, lang) })
                : t("dash.never", lang)}
            </span>
            <div>
              <WhatsAppButton phone={s.phone} name={s.name} lang={lang} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
