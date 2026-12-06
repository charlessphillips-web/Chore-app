import { ROOM_ORDER, roomOf, type Room } from './rooms.ts';

/** Chores grouped by room (Kitchen first), A–Z inside each room, empty rooms left out. */
export function groupByRoom<T extends { key: string; name: string; group?: string }>(
  chores: T[],
): { room: Room; list: T[] }[] {
  return ROOM_ORDER.map((room) => ({
    room,
    list: chores
      .filter((c) => roomOf(c) === room)
      .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())),
  })).filter((g) => g.list.length > 0);
}
