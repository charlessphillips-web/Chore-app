/**
 * The Sunday round-up: how many chores each person did this week (Monday to
 * Sunday), e.g. "You 3 · Fabio 1 · Fillip 0". Everyone's listed, even on 0.
 * Pure, so the Ranks page and the server say the same thing.
 */

/** Monday 00:00 of this week (on this clock). */
export function weekStart(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export interface WeekCount { uid: string; name: string; count: number }

/** Chores done since `since` per person, most first (sent-back ones don't count). */
export function weekCounts(
  logs: { userId: string; at: number; status?: string }[],
  members: { uid: string; username: string }[],
  since: number,
): WeekCount[] {
  const n = new Map<string, number>();
  for (const l of logs) if (l.at >= since && l.status !== 'rejected') n.set(l.userId, (n.get(l.userId) ?? 0) + 1);
  return members
    .map((m) => ({ uid: m.uid, name: m.username, count: n.get(m.uid) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** "You 3 · Fabio 1 · Fillip 0" (you're called "You", wherever you are). */
export function roundupLine(counts: WeekCount[], myUid: string): string {
  return counts.map((c) => `${c.uid === myUid ? 'You' : c.name} ${c.count}`).join(' · ');
}
