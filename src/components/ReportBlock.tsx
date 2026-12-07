import { useState } from 'react';
import { router } from 'expo-router';
import { useApp } from '../context/AppContext';
import { setBlocked } from '../lib/db';
import { toggleBlocked } from '../lib/block';
import { haptics } from '../lib/haptics';
import { confirm, ListGroup, ListRow, notify } from './ui';

/**
 * "Report" and "Block / Unblock" for a housemate (on their page), or for one
 * of their photos (logId). Nothing shows on your own things.
 */
export function ReportBlock({ uid, logId }: { uid: string; logId?: string }) {
  const { user, house, members, logs, blocked } = useApp();
  const [busy, setBusy] = useState(false);
  const them = members.find((m) => m.uid === uid);
  if (!user || !house || !them || uid === user.uid) return null;
  const isBlocked = blocked.includes(uid);
  // A photo that's already hidden for you can't be shown to us; you can still report the person.
  const photoHidden = !!logId && !!logs.find((l) => l.id === logId)?.hidden;
  const name = them.username;

  async function block() {
    if (!isBlocked) {
      const ok = await confirm(
        `Block ${name}?`,
        `You won't see ${name}'s photos and they can't send you notifications. Chores still take turns as normal, and ${name} isn't told. You can unblock them on their page.`,
        'Block',
      );
      if (!ok) return;
    }
    setBusy(true);
    try {
      await setBlocked(house!.id, user!.uid, toggleBlocked(blocked, uid, !isBlocked));
      haptics.success();
    } catch (e) {
      notify(isBlocked ? 'Could not unblock' : 'Could not block', (e as Error).message);
    }
    setBusy(false);
  }

  return (
    <ListGroup>
      <ListRow
        title={logId && !photoHidden ? 'Report this photo' : `Report ${name}`}
        icon="flag-outline"
        chevron
        onPress={() => { haptics.tap(); router.push({ pathname: '/report', params: logId && !photoHidden ? { uid, logId } : { uid } }); }}
      />
      <ListRow
        title={isBlocked ? `Unblock ${name}` : `Block ${name}`}
        subtitle={isBlocked ? 'Their photos are hidden and they can’t notify you' : undefined}
        icon={isBlocked ? 'person-add-outline' : 'remove-circle-outline'}
        danger={!isBlocked}
        onPress={busy ? undefined : block}
      />
    </ListGroup>
  );
}
