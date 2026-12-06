import { BATHROOM_TASKS, bathroomName, choreKey, makeChore, type HouseChore } from './chores.ts';

/**
 * Bathrooms are set up in steps (house setup and Settings → Bathrooms):
 * how many → each one's name and what's in it → (Settings) who uses which.
 * A bathroom is stored as a group of chores; its name is the group, and the
 * chore keys come from it, so a bathroom that keeps its name keeps its history.
 */
export type BathroomDraft = { name: string; toilet: boolean; shower: boolean; sink: boolean };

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
    return { name: g, toilet: has('toilet'), shower: has('shower'), sink: has('sink') };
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

/**
 * The house's chore list with its bathrooms replaced by these. Chores of a
 * bathroom that stays (same name) are kept as they were (on/off, size, who
 * uses it); only the whole clean's size follows what's in the room now.
 */
export function applyBathroomPlan(chores: HouseChore[], drafts: BathroomDraft[]): HouseChore[] {
  const others = chores.filter((c) => !c.group);
  const old = new Map(chores.filter((c) => c.group).map((c) => [c.key, c]));
  const fresh = bathroomChores(drafts)
    .filter((c) => !others.some((x) => x.key === c.key))
    .map((c) => {
      const was = old.get(c.key);
      if (!was) return c;
      return c.key.endsWith(' whole') ? { ...was, name: c.name, group: c.group, size: c.size } : { ...was, name: c.name, group: c.group };
    });
  return [...others, ...fresh];
}

/**
 * After bathrooms are removed: everyone's picks without them. Only people
 * whose picks change are returned; nothing left → null (uses all).
 */
export function pruneBathroomPicks(
  members: { uid: string; bathrooms?: string[] | null }[],
  keptGroups: string[],
): Record<string, string[] | null> {
  const out: Record<string, string[] | null> = {};
  for (const m of members) {
    if (!Array.isArray(m.bathrooms)) continue;
    const kept = m.bathrooms.filter((g) => keptGroups.includes(g));
    if (kept.length !== m.bathrooms.length) out[m.uid] = kept.length ? kept : null;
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
