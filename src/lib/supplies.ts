/**
 * Supplies rota: toilet roll for each bathroom, plus house things like bin
 * bags. Someone taps "We're out"; it becomes the turn of whoever (among the
 * people who use it) has bought it the fewest times, then spent the least.
 * They tap "I bought it" (with the price if they like) and it's tracked.
 */
import { bathroomUsers, choreKey, type HouseChore } from './chores.ts';

export interface Supply {
  id: string;
  name: string;
  /** Bathroom it's for (toilet roll), or null for the whole house. */
  group: string | null;
  status: 'ok' | 'out';
  outAt: number | null;
  outByName: string | null;
  turnUid: string | null;
  turnName: string | null;
  /** How many times each person has bought it. */
  buys: Record<string, number>;
  /** Pence each person has spent on it (only when they said the price). */
  spent: Record<string, number>;
  last: { uid: string; name: string; at: number; price: number | null } | null;
}

/** Quick picks when adding a house supply. */
export const SUPPLY_IDEAS = ['Bin bags', 'Washing-up liquid', 'Hand soap', 'Kitchen roll', 'Dishwasher tablets', 'Cleaning spray', 'Sponges'];

export const MAX_SUPPLY_PRICE = 5000;

/** Each bathroom's toilet roll has a fixed id. */
export const toiletRollId = (group: string) => `toilet roll ${choreKey(group)}`;

const blank = (id: string, name: string, group: string | null): Supply => ({
  id, name, group, status: 'ok', outAt: null, outByName: null, turnUid: null, turnName: null, buys: {}, spent: {}, last: null,
});

/**
 * Every supply to show: a toilet roll for each bathroom (even before anyone's
 * used it), then the house's own list. Toilet roll for removed bathrooms is hidden.
 */
export function allSupplies(saved: Supply[], chores: HouseChore[]): Supply[] {
  const groups = [...new Set(chores.filter((c) => c.group).map((c) => c.group!))];
  const rolls = groups.map((g) => saved.find((s) => s.id === toiletRollId(g)) ?? blank(toiletRollId(g), 'Toilet roll', g));
  const house = saved.filter((s) => !s.group).sort((a, b) => a.name.localeCompare(b.name));
  return [...rolls, ...house];
}

/** Who shares a supply: that bathroom's users, or everyone for house things. */
export function supplyUsers(s: Supply, chores: HouseChore[], members: { uid: string; bathrooms?: string[] | null }[]): string[] {
  const all = members.map((m) => m.uid);
  if (!s.group) return all;
  const users = bathroomUsers(s.group, chores, members);
  return users.length ? users : all;
}

/** Whose turn it is to buy: fewest buys, then least spent, then longest since they bought it. Away people are skipped (unless everyone is). */
export function pickBuyer<M extends { uid: string; away?: boolean }>(s: Supply, users: string[], members: M[]): M | null {
  const pool = members.filter((m) => users.includes(m.uid));
  const here = pool.filter((m) => !m.away);
  const list = here.length ? here : pool;
  if (!list.length) return null;
  const lastAt = (uid: string) => (s.last?.uid === uid ? s.last.at : 0);
  return [...list].sort((a, b) =>
    (s.buys[a.uid] ?? 0) - (s.buys[b.uid] ?? 0)
    || (s.spent[a.uid] ?? 0) - (s.spent[b.uid] ?? 0)
    || lastAt(a.uid) - lastAt(b.uid)
    || a.uid.localeCompare(b.uid))[0];
}

/** "£4.50" typed → pence, or null if blank. Throws on nonsense. */
export function parsePrice(text: string): number | null {
  const t = text.trim().replace(/^£/, '');
  if (!t) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) throw new Error('Type a price like 3.50');
  const p = Math.round(Number(t) * 100);
  if (p > MAX_SUPPLY_PRICE) throw new Error('That’s over £50. Leave it blank if you’d rather.');
  return p;
}

/** "Sam 3 · You 2 · Fillip 1" (most first). */
export function buyTally(s: Supply, nameOf: (uid: string) => string): string {
  return Object.entries(s.buys).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([u, n]) => `${nameOf(u)} ${n}`).join(' · ');
}
