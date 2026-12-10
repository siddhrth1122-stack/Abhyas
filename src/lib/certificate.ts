import { istDate } from "./time/ist";

// Certificate rule (spec 5.7, AC-42; architecture R2-8.2). Pure. The starter set is the business's situations with
// source 'seed' (owner-made situations never count). Earned when every starter situation has at least one passing
// attempt by the staff member, any persona. `dateEarned` is the IST date of the attempt that completed the set: the
// latest, over the starter situations, of the earliest passing attempt of each.
export type CertificateStatus = { earned: boolean; done: number; total: number; dateEarned: string | null };

export function certificateStatus(
  starterIds: string[],
  passes: { situationId: string; startedAt: Date }[],
): CertificateStatus {
  const first = new Map<string, number>();
  for (const p of passes) {
    const at = p.startedAt.getTime();
    const known = first.get(p.situationId);
    if (known === undefined || at < known) first.set(p.situationId, at);
  }
  const times = starterIds.flatMap((id) => {
    const at = first.get(id);
    return at === undefined ? [] : [at];
  });
  const total = starterIds.length;
  const earned = total > 0 && times.length === total;
  return { earned, done: times.length, total, dateEarned: earned ? istDate(new Date(Math.max(...times))) : null };
}
