/**
 * Home shows one big card per room (Kitchen, Living room, …). Tap a card → that
 * room's own page with its chore tiles. Kitchen supplies get their own card,
 * straight under Kitchen.
 */
import { ROOM_ORDER, type Room } from './rooms.ts';

export const SUPPLIES_ROOM = 'Kitchen supplies' as const;
export type HomeRoom = Room | typeof SUPPLIES_ROOM;

/** The order the cards sit in on Home. */
export const HOME_ROOMS: HomeRoom[] = ROOM_ORDER.flatMap((r): HomeRoom[] => (r === 'Kitchen' ? [r, SUPPLIES_ROOM] : [r]));

const SLUGS: Record<HomeRoom, string> = {
  Kitchen: 'kitchen',
  'Kitchen supplies': 'supplies',
  'Living room': 'living-room',
  Bathrooms: 'bathrooms',
  Outside: 'outside',
  Other: 'other',
};

/** "Living room" → "living-room", for the room page's address. */
export const roomSlug = (room: HomeRoom) => SLUGS[room];

/** "living-room" → "Living room"; anything else → undefined. */
export function roomFromSlug(slug: string | undefined): HomeRoom | undefined {
  return HOME_ROOMS.find((r) => SLUGS[r] === slug);
}

/**
 * A room card's text: "3 chores · 1 needs doing" (alert, shown in red) or
 * "2 chores · all done ✓". A tile needs doing when it's flagged (warn) or it's your turn (mine).
 */
export function roomCard(room: HomeRoom, tiles: { warn: boolean; mine?: boolean }[]): { title: string; line: string; alert: boolean } {
  const due = tiles.filter((t) => t.warn || t.mine).length;
  const supplies = room === SUPPLIES_ROOM;
  const noun = supplies ? 'item' : 'chore';
  const count = `${tiles.length} ${noun}${tiles.length === 1 ? '' : 's'}`;
  const status = due === 0
    ? (supplies ? 'all stocked ✓' : 'all done ✓')
    : supplies ? `${due} run out` : `${due} need${due === 1 ? 's' : ''} doing`;
  return { title: room, line: `${count} · ${status}`, alert: due > 0 };
}
