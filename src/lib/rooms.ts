/**
 * Home groups chore tiles by room, like Apple Home: Kitchen, Living room,
 * Bathrooms, Outside, Other. The room is guessed from the chore's name, so
 * custom chores land in the right place too.
 */
export type Room = 'Kitchen' | 'Living room' | 'Bathrooms' | 'Outside' | 'Other';
export const ROOM_ORDER: Room[] = ['Kitchen', 'Living room', 'Bathrooms', 'Outside', 'Other'];

const RULES: [RegExp, Room][] = [
  [/big bins|bin day|garden|lawn|recycl|outside|drive|yard|patio/, 'Outside'],
  [/toilet|\bloo\b|shower|bath|mirror/, 'Bathrooms'],
  [/kitchen|dish|plate|wash ?up|sink|microwave|oven|stove|hob|fridge|freezer|cook|bins?\b|kettle|toaster/, 'Kitchen'],
  [/sitting room|living room|lounge|hoover|vacuum|tidy|sofa|stairs|hall|floor|mop|dust|window/, 'Living room'],
];

/** Which room a chore belongs in. Bathroom groups always go in Bathrooms. */
export function roomOf(c: { key: string; group?: string }): Room {
  if (c.group) return 'Bathrooms';
  return RULES.find(([re]) => re.test(c.key))?.[1] ?? 'Other';
}

/**
 * A short tile name: "Cleaning kitchen surfaces" → "Surfaces",
 * "Emptying dishwasher" → "Dishwasher". Other names stay as they are.
 */
export function shortName(c: { key: string; name: string }): string {
  if (c.key === 'taking big bins out on bin days') return 'Big bins';
  // Kitchen chores sit under "Kitchen": "Putting kitchen stuff away" → "Putting stuff away".
  const name = roomOf(c) === 'Kitchen' ? c.name.replace(/\s+kitchen\b/i, '') : c.name;
  const m = /^(cleaning|emptying|tidying|wiping|descaling|defrosting)\s+(?:the\s+)?(.+)$/i.exec(name.trim());
  if (!m) return displayName(name);
  // It's already under Kitchen, so "Kitchen surfaces" → "Surfaces".
  const rest = m[2].replace(/^kitchen\s+(?=\S)/i, '');
  return rest[0].toUpperCase() + rest.slice(1);
}

/** "2h ago", "yesterday", "3 days ago", "3 weeks ago". */
export function agoShort(at: number, now: number): string {
  const h = Math.floor((now - at) / 3_600_000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  return `${Math.floor(d / 7)} weeks ago`;
}

/** Not done for 2 weeks or more: shown as a warning on the tile. */
export const isStale = (at: number, now: number) => now - at >= 14 * 24 * 3_600_000;

/** "kitchen floor" → "Kitchen floor" (names typed in lower case look unfinished). */
export const displayName = (name: string) => (name ? name[0].toUpperCase() + name.slice(1) : name);
