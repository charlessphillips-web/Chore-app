import { useApp } from '../context/AppContext';
import { useSupplies } from './useSupplies';
import { binNightNow } from '../lib/pushEvents';
import { BIG_BINS_KEY } from '../lib/pushMessages';
import { agoShort, isStale, roomOf, shortName } from '../lib/rooms';
import { bathroomUsers } from '../lib/chores';
import { isKitchenSupply, supplyUsers } from '../lib/supplies';
import { HOME_ROOMS, SUPPLIES_ROOM, type HomeRoom } from '../lib/roomCards';

/** Fits a half-width tile (they sit under "Kitchen supplies", so the context is clear). */
const SHORT_LABEL: Record<string, string> = { 'Washing-up liquid': 'Washing-up', 'Dishwasher tablets': 'Dish tablets' };

export interface HomeTile {
  key: string;
  name: string;
  label: string;
  sub: string;
  warn: boolean;
  mine: boolean;
  faded: boolean;
  room: HomeRoom;
  group?: string;
  supplyId?: string;
}

/**
 * Every tile on Home, grouped by room. Home shows a card per room; the room page
 * shows that room's tiles, so both use this.
 * `chores` is only the chore tiles (no supplies): empty means no chores are switched on.
 */
export function useHomeTiles(): { chores: HomeTile[]; rooms: { room: HomeRoom; list: HomeTile[] }[] } {
  const { user, house, members, openRequests, logs } = useApp();
  const supplies = useSupplies();
  if (!user || !house) return { chores: [], rooms: [] };

  const others = openRequests.filter((r) => r.assignedTo !== user.uid);
  const chores = house.chores.filter((c) => c.active);
  // Bathrooms show as one tile each (tap to pick toilet / shower / sink / whole).
  const base: { key: string; name: string; group?: string; groupSub?: string }[] = [];
  for (const c of chores) {
    if (!c.group) base.push({ key: c.key, name: c.name });
    else if (!base.some((t) => t.group === c.group)) {
      const users = bathroomUsers(c.group, house.chores, members);
      base.push({
        key: `group:${c.group}`, name: c.group, group: c.group,
        groupSub: users.includes(user.uid) ? 'Yours' : 'Not one you use',
      });
    }
  }
  const now = new Date();
  const nowMs = now.getTime();
  // Bin night: the big bins tile says "Tonight" until someone logs them.
  const binEve = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 12 ? 1 : 0), 18).getTime();
  const binNight = binNightNow(house.bins, now).filter(() => !logs.some((l) => l.choreKey === BIG_BINS_KEY && l.at >= binEve && l.status !== 'rejected'));
  // Each tile: short name, one status line, and whether it's yours (filled in).
  // Bathrooms you don't use still show (faded, after yours) so you can tap in and join.
  const notMine = (t: { groupSub?: string }) => t.groupSub === 'Not one you use';
  const tiles = [...base.filter((t) => !notMine(t)), ...base.filter(notMine)].map((t): HomeTile => {
    if (notMine(t)) {
      return { ...t, label: t.name.replace(/ bathroom$/i, ''), sub: 'Tap to join', warn: false, mine: false, faded: true, room: 'Bathrooms' };
    }
    const inTile = (key: string) => (t.group ? chores.some((c) => c.group === t.group && c.key === key) : key === t.key);
    const mine = openRequests.find((r) => r.assignedTo === user.uid && inTile(r.choreKey));
    const waiting = others.find((r) => inTile(r.choreKey));
    const tonight = t.key === BIG_BINS_KEY && binNight.length > 0;
    const last = logs.find((l) => inTile(l.choreKey) && l.status !== 'rejected');
    let sub = t.groupSub ?? '';
    let warn = false;
    if (mine) sub = mine.kind === 'redo' ? 'Redo' : 'Your turn';
    else if (tonight) { sub = now.getHours() < 12 ? 'This morning' : 'Tonight'; warn = true; }
    else if (waiting) sub = `${waiting.kind === 'redo' ? 'Redo:' : 'Waiting on'} ${waiting.assignedToName}`;
    else if (last && !t.group) {
      sub = `${last.userId === user.uid ? 'You' : last.username} · ${agoShort(last.at, nowMs)}`;
      if (isStale(last.at, nowMs)) { sub = agoShort(last.at, nowMs); warn = true; }
    }
    // A bathroom's toilet roll and hand soap live inside it: the tile says when one's run out (yours to buy first).
    const outs = t.group ? supplies.filter((x) => x.group === t.group && x.status === 'out') : [];
    const out = outs.find((x) => x.turnUid === user.uid) ?? outs[0];
    let mineNow = !!mine;
    if (out && !mine && !waiting) {
      if (out.turnUid === user.uid) { sub = `Buy ${out.name.toLowerCase()}`; mineNow = true; }
      else { sub = `Out of ${out.name.toLowerCase()}`; warn = true; }
    }
    return { ...t, label: t.group ? t.name.replace(/ bathroom$/i, '') : shortName(t), sub, warn, mine: mineNow, faded: false, room: roomOf(t) };
  });
  // Supplies with their own tiles: kitchen supplies (whole house), and toilet roll
  // only when the house has no bathrooms set up (otherwise it's inside each bathroom).
  const supplyTiles = supplies
    .filter((x) => isKitchenSupply(x) || (!x.group && supplyUsers(x, house.chores, members).includes(user.uid)))
    .map((x): HomeTile => {
      const myTurn = x.status === 'out' && x.turnUid === user.uid;
      const sub = x.status === 'out'
        ? (myTurn ? 'Your turn to buy' : `${x.turnName}'s turn to buy`)
        : x.last ? `${x.last.uid === user.uid ? 'You' : x.last.name} · ${agoShort(x.last.at, nowMs)}` : 'Stocked';
      return {
        key: `supply:${x.id}`, name: x.name, label: SHORT_LABEL[x.name] ?? x.name, sub, warn: x.status === 'out' && !myTurn, mine: myTurn,
        room: isKitchenSupply(x) ? SUPPLIES_ROOM : 'Bathrooms', supplyId: x.id, faded: false,
      };
    });
  const allTiles = [...tiles, ...supplyTiles];
  const rooms = HOME_ROOMS.map((room) => ({ room, list: allTiles.filter((t) => t.room === room) })).filter((r) => r.list.length > 0);
  return { chores: tiles, rooms };
}
