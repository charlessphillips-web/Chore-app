import type { Away } from './away.ts';

const day = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Words for the small ✈️ button on Home (top right): away?, away till…, or a trip coming up. */
export function awayCardText(trip: Away | null, now: number): { title: string; sub: string; on: boolean } {
  if (!trip) return { title: '✈️ Away?', sub: 'Pause turns', on: false };
  if (trip.from <= now) return { title: '✈️ Away', sub: `till ${day(trip.until - 1)}`, on: true };
  return { title: '✈️ Trip', sub: `from ${day(trip.from)}`, on: false };
}
