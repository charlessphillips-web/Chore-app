/** The bell: your recent notifications (lib/inbox.ts) and how many are new. */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useApp } from '../context/AppContext';
import { watchBonuses, type Bonus } from '../lib/db';
import { inboxItems, unseenCount, type InboxItem } from '../lib/inbox';
import { useSupplies } from './useSupplies';

const key = (uid: string) => `rotawise.inboxSeen.${uid}`;
// Shared so the bell on Home updates as soon as the list is opened.
let seen: Record<string, number> = {};
const listeners = new Set<() => void>();

export function markInboxSeen(uid: string, at: number) {
  seen = { ...seen, [uid]: at };
  listeners.forEach((l) => l());
  AsyncStorage.setItem(key(uid), String(at)).catch(() => {});
}

export function useInbox(): { items: InboxItem[]; unseen: number } {
  const { user, house, logs, openRequests, offers, members } = useApp();
  const [bonuses, setBonuses] = useState<Bonus[]>([]);
  const supplies = useSupplies();
  const [, bump] = useState(0);
  const uid = user?.uid;
  const houseId = house?.id;

  useEffect(() => (houseId ? watchBonuses(houseId, setBonuses, () => {}) : undefined), [houseId]);
  useEffect(() => {
    const l = () => bump((n) => n + 1);
    listeners.add(l);
    if (uid && seen[uid] === undefined) {
      AsyncStorage.getItem(key(uid)).then((v) => {
        if (seen[uid] === undefined) { seen = { ...seen, [uid]: Number(v) || 0 }; l(); }
      }).catch(() => {});
    }
    return () => { listeners.delete(l); };
  }, [uid]);

  if (!uid) return { items: [], unseen: 0 };
  const items = inboxItems({
    uid, now: new Date().getTime(), logs, requests: openRequests, offers, bonuses, supplies,
    nameOf: (u) => members.find((m) => m.uid === u)?.username ?? 'Someone',
  });
  return { items, unseen: seen[uid] === undefined ? 0 : unseenCount(items, seen[uid]) };
}
