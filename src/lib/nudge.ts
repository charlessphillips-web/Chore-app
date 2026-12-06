/**
 * When a housemate can nudge whoever's turn it is: every 30 minutes, and
 * never overnight (11pm–8am), so nobody gets buzzed at 2am.
 * Pure, so the phone, the rules tests and the server all agree.
 */
export const NUDGE_EVERY_MS = 30 * 60_000;
export const QUIET_FROM = 23;
export const QUIET_UNTIL = 8;

/** 11pm–8am on this clock (phones and the server both run on UK time). */
export function nudgeQuiet(d: Date): boolean {
  const h = d.getHours();
  return h >= QUIET_FROM || h < QUIET_UNTIL;
}

export type NudgeState = { kind: 'ready' } | { kind: 'wait'; mins: number } | { kind: 'quiet' };

/** What the Nudge button should show right now. */
export function nudgeState(lastNudgedAt: number | null, now: Date): NudgeState {
  if (nudgeQuiet(now)) return { kind: 'quiet' };
  const wait = lastNudgedAt ? lastNudgedAt + NUDGE_EVERY_MS - now.getTime() : 0;
  if (wait > 0) return { kind: 'wait', mins: Math.max(1, Math.ceil(wait / 60_000)) };
  return { kind: 'ready' };
}
