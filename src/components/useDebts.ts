/** Who owes whom in the house right now (see lib/debts.ts). */
import { useApp } from '../context/AppContext';
import { openDebts, type Debt } from '../lib/debts';
import { effectiveStatus } from '../lib/review';

export function useDebts(): Debt[] {
  const { offers, logs } = useApp();
  return openDebts(offers, (o) => {
    const l = logs.find((x) => x.id === o.logId);
    // Older chores drop out of the recent list: count them as checked (they're over 24 hours old).
    if (!l) return { at: o.createdAt, checked: true };
    const s = effectiveStatus(l);
    return { at: l.at, checked: s === 'verified' || s === 'auto_verified' };
  });
}
