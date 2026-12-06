/**
 * Supplies rotas. Toilet roll and hand soap: one each for every bathroom, shared
 * by the people who use it (or one for the house if there are no bathrooms set
 * up). Kitchen supplies (washing-up liquid, dishwasher tablets, bin bags): one
 * each for the whole house.
 * Someone taps "We're out"; it becomes the turn of whoever (among the people
 * who share it) has bought it the fewest times, then spent the least. They tap
 * "I bought it" (with the price if they like).
 */
import { bathroomUsers, choreKey, type HouseChore } from './chores.ts';

export interface Supply {
  id: string;
  name: string;
  /** Bathroom it's for (toilet roll, hand soap), or null for the whole house. */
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
  /** Who bought it last, and the photo they took of it (small JPEG, base64). */
  last: { uid: string; name: string; at: number; price: number | null; photo?: string | null } | null;
}

export const MAX_SUPPLY_PRICE = 5000;

/** Things each bathroom has its own of (its users take turns buying them). */
export const BATHROOM_ITEMS = [
  { base: 'toilet roll', name: 'Toilet roll' },
  { base: 'hand soap', name: 'Hand soap' },
] as const;

/** Each bathroom's item has a fixed id: "toilet roll top floor bathroom" ("toilet roll" for the whole house). */
export const bathroomSupplyId = (base: string, group: string | null) => (group ? `${base} ${choreKey(group)}` : base);
export const toiletRollId = (group: string | null) => bathroomSupplyId('toilet roll', group);

/** Which icon a supply uses: "hand soap top floor bathroom" → "hand soap". */
export const supplyIcon = (id: string) => BATHROOM_ITEMS.find((i) => id === i.base || id.startsWith(`${i.base} `))?.base ?? id;

const blank = (id: string, name: string, group: string | null): Supply => ({
  id, name, group, status: 'ok', outAt: null, outByName: null, turnUid: null, turnName: null, buys: {}, spent: {}, last: null,
});

/** House-wide kitchen supplies (shown under "Kitchen supplies" on Home). Dishwasher tablets only if there's a dishwasher chore. */
const KITCHEN: { id: string; name: string; needs?: RegExp }[] = [
  { id: 'washing-up liquid', name: 'Washing-up liquid' },
  { id: 'dishwasher tablets', name: 'Dishwasher tablets', needs: /dishwasher/i },
  { id: 'bin bags', name: 'Bin bags' },
];

/** Every supply name the database accepts (the rules check the same list). */
export const SUPPLY_NAMES = [...BATHROOM_ITEMS.map((i) => i.name), ...KITCHEN.map((k) => k.name)];

/** Where a supply's own page is (notifications and to-do links go straight there). */
export const supplyUrl = (id: string) => `/supply/${encodeURIComponent(id)}`;

export const isKitchenSupply = (s: Pick<Supply, 'id'>) => KITCHEN.some((k) => k.id === s.id);

/**
 * Toilet roll and hand soap for each bathroom (even before anyone's bought any),
 * or one of each for the whole house if there are no bathrooms; then the kitchen supplies.
 */
export function allSupplies(saved: Supply[], chores: HouseChore[]): Supply[] {
  // Bathrooms with chores switched on (same as Home), plus any whose roll is still out (so the turn isn't lost).
  const groups = [...new Set([
    ...chores.filter((c) => c.group && c.active).map((c) => c.group!),
    ...saved.filter((s) => s.status === 'out' && s.group && !isKitchenSupply(s)).map((s) => s.group!),
  ])];
  const list = groups.length ? groups : [null];
  const rolls = list.flatMap((g) => BATHROOM_ITEMS.map((i) => {
    const id = bathroomSupplyId(i.base, g);
    return saved.find((s) => s.id === id) ?? blank(id, i.name, g);
  }));
  const kitchen = KITCHEN
    .filter((k) => !k.needs || chores.some((c) => c.active && (k.needs!.test(c.key) || k.needs!.test(c.name)))
      || saved.some((s) => s.id === k.id && s.status === 'out'))
    .map((k) => saved.find((s) => s.id === k.id) ?? blank(k.id, k.name, null));
  return [...rolls, ...kitchen];
}

/** Who shares it: that bathroom's users, or everyone. */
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
