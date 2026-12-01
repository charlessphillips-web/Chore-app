/**
 * Money between housemates (from chore deals). Rotawise never holds money,
 * so it keeps things fair another way:
 *  - Whoever did the chore keeps its points until they're paid; when the
 *    payer pays, the points move to the payer.
 *  - Everyone in the house can see who owes what, and for how long.
 *  - You can't offer money for a chore while you still owe someone.
 *  - "Settle up" works out the fewest payments to clear everything.
 */
import { formatPrice } from './money.ts';

const DAY = 86_400_000;

export interface Debt {
  offerId: string;
  /** Who pays (the person who offered the money). */
  from: string;
  fromName: string;
  /** Who's owed (the person who did the chore). */
  to: string;
  toName: string;
  /** Pence. */
  amount: number;
  chore: string;
  /** When the chore was done. */
  since: number;
}

interface OfferLike {
  id: string; status: string; paid: boolean; fromUid: string; fromName: string;
  doerUid: string | null; doerName: string | null; price: number; agreedPrice: number | null;
  choreName: string; logId: string | null;
}

/** Deals where the chore's been done and checked, but nobody's paid yet. */
export function openDebts<O extends OfferLike>(offers: O[], logDone: (offer: O) => { at: number; checked: boolean } | null): Debt[] {
  const out: Debt[] = [];
  for (const o of offers) {
    if (o.status !== 'done' || o.paid || !o.doerUid) continue;
    const l = logDone(o);
    if (!l?.checked) continue;
    out.push({
      offerId: o.id, from: o.fromUid, fromName: o.fromName, to: o.doerUid, toName: o.doerName ?? 'Someone',
      amount: o.agreedPrice ?? o.price, chore: o.choreName, since: l.at,
    });
  }
  return out.sort((a, b) => a.since - b.since);
}

/** "6 days", "today". */
export function owedFor(since: number, now: number): string {
  const d = Math.floor((now - since) / DAY);
  return d <= 0 ? 'today' : d === 1 ? '1 day' : `${d} days`;
}

/** Why you can't offer money right now (you owe someone), or null if you can. */
export function payUpFirst(me: string, debts: Debt[]): string | null {
  const mine = debts.filter((d) => d.from === me);
  if (!mine.length) return null;
  const total = mine.reduce((n, d) => n + d.amount, 0);
  const who = [...new Set(mine.map((d) => d.toName))];
  return `Pay ${who.length === 1 ? who[0] : 'your housemates'} ${formatPrice(total)} first. You can't offer money for chores while you owe some.`;
}

export interface Transfer { from: string; fromName: string; to: string; toName: string; amount: number }

/**
 * The fewest payments that clear every debt (like Splitwise). E.g. Fillip
 * owes Cam £50 and Cam owes you £3 → Fillip pays Cam £47 and Fillip pays you £3.
 */
export function settleUp(debts: Debt[]): Transfer[] {
  const bal = new Map<string, number>();
  const names = new Map<string, string>();
  for (const d of debts) {
    bal.set(d.from, (bal.get(d.from) ?? 0) - d.amount);
    bal.set(d.to, (bal.get(d.to) ?? 0) + d.amount);
    names.set(d.from, d.fromName);
    names.set(d.to, d.toName);
  }
  const owe = [...bal].filter(([, v]) => v < 0).map(([k, v]) => ({ k, v: -v })).sort((a, b) => b.v - a.v || (a.k < b.k ? -1 : 1));
  const get = [...bal].filter(([, v]) => v > 0).map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v || (a.k < b.k ? -1 : 1));
  const out: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < owe.length && j < get.length) {
    const amt = Math.min(owe[i].v, get[j].v);
    if (amt > 0) out.push({ from: owe[i].k, fromName: names.get(owe[i].k)!, to: get[j].k, toName: names.get(get[j].k)!, amount: amt });
    owe[i].v -= amt;
    get[j].v -= amt;
    if (owe[i].v === 0) i++;
    if (get[j].v === 0) j++;
  }
  return out;
}

/** The deals a settle-up payment from → to clears (only direct debts between the two). */
export function directDebts(debts: Debt[], from: string, to: string): Debt[] {
  return debts.filter((d) => d.from === from && d.to === to);
}
