import { awayLabel, type Away } from './away.ts';

/** Words for the ✈️ card on Home: going away?, away till..., or a trip coming up. */
export function awayCardText(trip: Away | null, now: number): { title: string; sub: string; on: boolean } {
  if (!trip) return { title: '✈️ Going away?', sub: "Pause your turns while you're gone", on: false };
  if (trip.from <= now) return { title: `✈️ Away till ${awayLabel(trip)}`, sub: 'Your turns are paused · tap to change', on: true };
  return { title: `✈️ Going away ${awayLabel({ from: trip.from, until: trip.from + 1 })}`, sub: 'Your turns pause then · tap to change', on: false };
}
