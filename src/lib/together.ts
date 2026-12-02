/**
 * "Did it with…": a chore done by more than one person. The points are
 * shared out in halves (so 3 points between two is 1.5 each), never less
 * than half a point each. Whoever logs it gets their share straight away;
 * each helper claims theirs (so nobody gets added without knowing).
 */

/** At most this many helpers on one chore. */
export const MAX_HELPERS = 3;

/** Each person's share, rounded to the nearest half point. */
export function shareOf(points: number, people: number): number {
  if (people <= 1) return points;
  return Math.max(0.5, Math.round((points / people) * 2) / 2);
}

/** "1 point", "1.5 points". */
export const pointsLabel = (n: number) => `${n} point${n === 1 ? '' : 's'}`;

/** "Sam", "Sam and Maya", "Sam, Maya and Cam". */
export function namesList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Can this person still claim their share of a shared chore? */
export function canClaim(
  log: { with?: string[] | null; withClaimed?: string[] | null; status: string; period: string | null },
  uid: string,
  currentPeriod: string,
): boolean {
  return (log.with ?? []).includes(uid) && !(log.withClaimed ?? []).includes(uid) && log.status !== 'rejected' && log.period === currentPeriod;
}
