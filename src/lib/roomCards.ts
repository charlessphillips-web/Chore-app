/**
 * Home shows one thin row per room (Kitchen, Living room, …). Tap a row → its
 * chore tiles slide open underneath. Kitchen supplies get their own row,
 * straight under Kitchen.
 */
import { ROOM_ORDER, type Room } from './rooms.ts';

export const SUPPLIES_ROOM = 'Kitchen supplies' as const;
export type HomeRoom = Room | typeof SUPPLIES_ROOM;

/** The order the cards sit in on Home. */
export const HOME_ROOMS: HomeRoom[] = ROOM_ORDER.flatMap((r): HomeRoom[] => (r === 'Kitchen' ? [r, SUPPLIES_ROOM] : [r]));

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

/** The few words on the right of a room row, and their colour. */
export type RoomTone = 'you' | 'warn' | 'ok';

/**
 * "1 for you" (your turn, purple) beats "2 need doing" / "1 run out" (orange),
 * which beats "all done ✓" / "all stocked ✓" (green).
 */
export function roomStatus(room: HomeRoom, tiles: { warn: boolean; mine?: boolean }[]): { text: string; tone: RoomTone } {
  const mine = tiles.filter((t) => t.mine).length;
  if (mine > 0) return { text: `${mine} for you`, tone: 'you' };
  const due = tiles.filter((t) => t.warn).length;
  const supplies = room === SUPPLIES_ROOM;
  if (due > 0) return { text: supplies ? `${due} run out` : `${due} need${due === 1 ? 's' : ''} doing`, tone: 'warn' };
  return { text: supplies ? 'all stocked ✓' : 'all done ✓', tone: 'ok' };
}

/** A room starts open on Home when it's your turn in it. */
export const startsOpen = (tiles: { mine?: boolean }[]) => tiles.some((t) => t.mine);
