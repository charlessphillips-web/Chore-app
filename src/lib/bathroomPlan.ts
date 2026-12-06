import { BATHROOM_TASKS, bathroomName, bathroomUsers, choreKey, makeChore, type HouseChore } from './chores.ts';

/**
 * Bathrooms are set up in steps (house setup and Settings → Bathrooms):
 * how many → each one's name and what's in it → (Settings) who uses which.
 * A bathroom is stored as a group of chores; its name is the group. Chore keys
 * (what turn counts are stored under) come from the name it was first given
 * and stay the same when it's renamed.
 */
export type BathroomDraft = {
  name: string; toilet: boolean; shower: boolean; sink: boolean;
  /** The bathroom it was when the steps started (its saved name); missing = a new one. */
  from?: string;
};

export type BathroomStep = { kind: 'count' } | { kind: 'room'; i: number } | { kind: 'people' };

/** Name chips on each bathroom's step ("+ Other…" types your own). */
export const BATHROOM_SUGGESTIONS = ['Main', 'Ensuite', 'Downstairs loo', 'Upstairs'];
/** Most bathrooms the stepper (5+) goes up to. 8 × 4 chores keeps the house under its 60-chore limit. */
export const MAX_BATHROOMS = 8;

const FIXTURES = ['toilet', 'shower', 'sink'] as const;

export const newDraft = (): BathroomDraft => ({ name: 'Bathroom', toilet: true, shower: true, sink: true });

/** Keeps the first `n` bathrooms; new ones start as "Bathroom" with everything ticked. */
export function resizeDrafts(drafts: BathroomDraft[], n: number): BathroomDraft[] {
  return Array.from({ length: n }, (_, i) => drafts[i] ?? newDraft());
}

/** The house's bathrooms as drafts, in the order they were added. */
export function draftsFromChores(chores: HouseChore[]): BathroomDraft[] {
  const groups = [...new Set(chores.filter((c) => c.group).map((c) => c.group!))];
  return groups.map((g) => {
    const keys = chores.filter((c) => c.group === g).map((c) => c.key);
    const has = (f: string) => keys.some((k) => k.endsWith(` ${f}`));
    return { name: g, from: g, toilet: has('toilet'), shower: has('shower'), sink: has('sink') };
  });
}

/** Final names: "Main" → "Main bathroom" (as before), and duplicates get " 2", " 3"… */
export function bathroomNames(drafts: BathroomDraft[]): string[] {
  const bases = drafts.map((d) => bathroomName(d.name));
  // The first bathroom with each name keeps it; later ones with the same name get the next free number.
  const first = bases.map((b, i) => bases.findIndex((x) => choreKey(x) === choreKey(b)) === i);
  const used = new Set(bases.filter((_, i) => first[i]).map(choreKey));
  return bases.map((own, i) => {
    if (first[i]) return own;
    const base = bases[bases.findIndex((x) => choreKey(x) === choreKey(own))]; // spelt like the first one
    let n = 2;
    while (used.has(choreKey(`${base} ${n}`))) n++;
    used.add(choreKey(`${base} ${n}`));
    return `${base} ${n}`;
  });
}

/** Can move on from a bathroom's step: it has a name and something to clean. */
export const roomOk = (d: BathroomDraft) => choreKey(bathroomName(d.name)).length >= 2 && (d.toilet || d.shower || d.sink);

/**
 * The chores for these bathrooms: only the bits each one has, plus a "whole"
 * clean worth all of them when there's more than one bit.
 */
export function bathroomChores(drafts: BathroomDraft[]): HouseChore[] {
  const names = bathroomNames(drafts);
  return drafts.flatMap((d, i) => {
    const group = names[i];
    const bits = BATHROOM_TASKS.filter((t) => FIXTURES.some((f) => f === t.key && d[f]));
    const tasks = bits.length > 1
      ? [...bits, { key: 'whole', name: d.toilet && !d.shower ? 'Whole loo' : 'Whole bathroom', needs: 'needs a full clean', size: bits.length }]
      : bits;
    return tasks.map((t) => ({
      ...makeChore(`${group} ${t.key}`, `${group}: ${t.needs}`, t.size as 1 | 2 | 3),
      name: `${group}: ${t.name}`,
      group,
      users: [] as string[],
    }));
  });
}

/** "top floor bathroom shower" → "shower" (bathroom chore keys end in the bit they clean). */
const bitOf = (key: string) => key.slice(key.lastIndexOf(' ') + 1);

/**
 * The house's chore list with its bathrooms replaced by these. A bathroom that
 * stays (renamed or not) keeps its chores' keys, so its turn counts carry on,
 * and their on/off and size; the whole clean's size follows what's in the room
 * now. Who uses it comes from people's picks, so the old admin list (`users`)
 * is cleared.
 */
export function applyBathroomPlan(chores: HouseChore[], drafts: BathroomDraft[]): HouseChore[] {
  const others = chores.filter((c) => !c.group);
  const taken = new Set(others.map((c) => c.key));
  const names = bathroomNames(drafts);
  const fresh = bathroomChores(drafts);
  // First the chores of bathrooms that stay, on their old keys…
  const out: (HouseChore | null)[] = fresh.map((c) => {
    const from = drafts[names.indexOf(c.group!)].from;
    const was = from ? chores.find((x) => x.group === from && bitOf(x.key) === bitOf(c.key)) : undefined;
    if (!was || taken.has(was.key)) return null;
    taken.add(was.key);
    return { ...was, name: c.name, needs: c.needs, group: c.group, users: [], ...(bitOf(c.key) === 'whole' ? { size: c.size } : {}) };
  });
  // …then new ones, on a key nothing else has ("bathroom 2 toilet" if "bathroom toilet" is taken).
  return [...others, ...fresh.map((c, j) => {
    if (out[j]) return out[j]!;
    let key = c.key;
    for (let n = 2; taken.has(key); n++) key = choreKey(`${c.group} ${n} ${bitOf(c.key)}`);
    taken.add(key);
    return { ...c, key };
  })];
}

/** What saving changes, for the confirm: bathrooms removed and renamed. */
export function bathroomChanges(chores: HouseChore[], drafts: BathroomDraft[]) {
  const names = bathroomNames(drafts);
  const groups = [...new Set(chores.filter((c) => c.group).map((c) => c.group!))];
  return {
    removed: groups.filter((g) => !drafts.some((d) => d.from === g)),
    renamed: drafts.flatMap((d, i) => (d.from && d.from !== names[i] ? [{ from: d.from, to: names[i] }] : [])),
  };
}

/** Someone's saved bathrooms as positions in the steps (null = not picked, uses all). */
export function pickedIndices(bathrooms: string[] | null | undefined, drafts: BathroomDraft[]): number[] | null {
  if (!Array.isArray(bathrooms)) return null;
  return drafts.flatMap((d, i) => (d.from && bathrooms.includes(d.from) ? [i] : []));
}

/**
 * Someone's bathrooms as saved (bathroom names; null = not picked, uses all).
 * Older houses: someone on the admin's old "who uses it" list (`users` on a
 * bathroom's chores) has picked the bathrooms they use under those lists:
 * the ones listing them, plus any with no list (everyone).
 */
export function savedPicks(m: { uid: string; bathrooms?: string[] | null }, chores: HouseChore[]): string[] | null {
  if (Array.isArray(m.bathrooms)) return m.bathrooms;
  if (!chores.some((c) => c.group && (c.users ?? []).includes(m.uid))) return null;
  const groups = [...new Set(chores.filter((c) => c.group).map((c) => c.group!))];
  return groups.filter((g) => bathroomUsers(g, chores, [{ uid: m.uid, bathrooms: null }]).includes(m.uid));
}

/** Step 3's "Uses all": every bathroom, by position. */
export const everyBathroom = (count: number) => Array.from({ length: count }, (_, i) => i);

/** Anything in the steps not saved yet: bathrooms changed, or someone's picks (step 3). */
export function bathroomsChanged(chores: HouseChore[], drafts: BathroomDraft[], edits: Record<string, number[] | null>): boolean {
  return Object.keys(edits).length > 0 || JSON.stringify(drafts) !== JSON.stringify(draftsFromChores(chores));
}

/**
 * Everyone's bathrooms after saving, for the people whose picks change only:
 * renamed bathrooms follow their new name, removed ones drop off, and `edits`
 * (step 3, by position) replace what someone had. Nothing left → null (uses all).
 * Saving clears the old admin lists, so those on one get it written as their picks.
 */
export function bathroomPicksAfter(
  members: { uid: string; bathrooms?: string[] | null }[],
  drafts: BathroomDraft[],
  edits: Record<string, number[] | null> = {},
  chores: HouseChore[] = [],
): Record<string, string[] | null> {
  const names = bathroomNames(drafts);
  const out: Record<string, string[] | null> = {};
  for (const m of members) {
    const picked = (m.uid in edits ? edits[m.uid] : pickedIndices(savedPicks(m, chores), drafts))?.filter((i) => i < names.length);
    const next = picked && picked.length ? picked.map((i) => names[i]) : null;
    const was = Array.isArray(m.bathrooms) ? m.bathrooms : null;
    const same = next === was || (!!next && !!was && next.length === was.length && next.every((g) => was.includes(g)));
    if (!same) out[m.uid] = next;
  }
  return out;
}

/** Admin's row on Home when housemates haven't got a bathroom (2+ bathrooms only). */
export function bathroomNudge(
  members: { uid: string; username: string; bathrooms?: string[] | null }[],
  myUid: string,
  bathroomCount: number,
): string | null {
  if (bathroomCount < 2) return null;
  const waiting = members.filter((m) => m.uid !== myUid && m.bathrooms == null);
  if (waiting.length === 0) return null;
  if (waiting.length === 1) return `${waiting[0].username} joined. Which bathroom do they use?`;
  return `${waiting.length} housemates haven't got a bathroom yet`;
}

export function nextBathroomStep(step: BathroomStep, count: number, withPeople: boolean): BathroomStep | null {
  if (step.kind === 'count') return { kind: 'room', i: 0 };
  if (step.kind === 'room' && step.i < count - 1) return { kind: 'room', i: step.i + 1 };
  if (step.kind === 'room' && withPeople && count >= 2) return { kind: 'people' };
  return null;
}

/** null = Back leaves the steps. */
export function prevBathroomStep(step: BathroomStep, count: number): BathroomStep | null {
  if (step.kind === 'people') return { kind: 'room', i: count - 1 };
  if (step.kind === 'room') return step.i > 0 ? { kind: 'room', i: step.i - 1 } : { kind: 'count' };
  return null;
}
