import "server-only";
import { t } from "../../copy";
import type { Sql } from "../db/client";
import { deleteSubscriptionById, dueSubscriptions, markReminded } from "../db/push";
import { pushState, sendPush } from "../push";

const GAP_MS = 3 * 24 * 60 * 60 * 1000; // 3 days (spec 5.7, OQ-19)

// Reminder job (spec 5.7, AC-45, architecture R2-11). Final signature; the body is written by WP-N.
// For each active staff member with a subscription, no attempt in the last 3 days and no reminder in the last 3 days:
// one push to each subscription (title app.name, body push.body in the subscription's language, URL "/"), then
// last_reminded_at = now. A 404 or 410 deletes the subscription. Does nothing while push is off.
export async function runReminders(now: Date, sql: Sql): Promise<Record<string, number>> {
  if (!pushState().enabled) return {};
  const due = await dueSubscriptions(new Date(now.getTime() - GAP_MS), sql);
  const counts = { staff: 0, sent: 0, gone: 0, failed: 0 };
  for (const sub of due) {
    const result = await sendPush(sub, {
      title: t("app.name", sub.lang),
      body: t("push.body", sub.lang, { name: sub.name }),
      url: "/",
    });
    if (result === "ok") counts.sent++;
    else if (result === "failed") counts.failed++;
    else {
      counts.gone++;
      await deleteSubscriptionById(sub.id, sql);
    }
  }
  const userIds = [...new Set(due.map((s) => s.userId))];
  await markReminded(userIds, now, sql);
  counts.staff = userIds.length;
  return counts;
}
