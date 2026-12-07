/**
 * Sends push notifications from this phone (until the Rotawise server is
 * switched on: functions/, which needs Firebase's Blaze plan). Uses the same
 * wording and sizes as the server will (pushMessages.ts).
 */
import { ownerAlertMessages, toExpo, type PushMessage } from './pushMessages';
import { wants } from './notifyPrefs';
import { mutedBy } from './block';
import { auth } from './firebase';
import type { Member } from './types';

export interface Send { to: string[]; msg: PushMessage }

export async function sendNotifications(members: Member[], sends: Send[]): Promise<boolean> {
  const byUid = new Map(members.map((m) => [m.uid, m]));
  const me = auth.currentUser?.uid ?? null;
  const msgs = sends.flatMap((s) => [...new Set(s.to)].flatMap((u) => {
    const m = byUid.get(u);
    return m?.pushToken && wants(m.notifPrefs, s.msg.kind) && !mutedBy(m, me) ? [toExpo(s.msg, m.pushToken)] : [];
  }));
  if (!msgs.length) return false;
  try {
    let ok = false;
    for (let i = 0; i < msgs.length; i += 100) {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(msgs.slice(i, i + 100)),
      });
      const json = await res.json();
      ok = ok || (res.ok && Array.isArray(json?.data) && json.data.some((r: { status?: string }) => r.status === 'ok'));
    }
    return ok;
  } catch {
    return false;
  }
}

/** Fire and forget: a notification failing never stops the action. */
export const notifyQuietly = (members: Member[], sends: Send[]) => { sendNotifications(members, sends).catch(() => {}); };

/**
 * Owner alert (new bug report / idea) sent from this phone. Never throws.
 * The addresses are read in db.ts (notifyOwners) so this file stays free of db imports.
 */
export async function sendOwnerAlert(alert: { title: string; body: string; url: string }, tokens: string[]) {
  try {
    const msgs = ownerAlertMessages(alert, tokens);
    for (let i = 0; i < msgs.length; i += 100) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(msgs.slice(i, i + 100)),
      });
    }
  } catch {
    // an alert failing never matters to the person sending feedback
  }
}

/**
 * Invisible wake-up to housemates' phones: "the bins are done", so they
 * cancel tonight's bin reminders (see binsDoneTask.ts). No sound or banner.
 */
export async function sendBinsDone(members: Member[], to: string[]) {
  await sendWake(members, to, { binsDone: true });
}

/** Invisible push that wakes housemates' phones to do something (e.g. cancel reminders). */
export async function sendWake(members: Member[], to: string[], data: Record<string, unknown>) {
  const msgs = members
    .filter((m) => to.includes(m.uid) && m.pushToken)
    .map((m) => ({ to: m.pushToken!, contentAvailable: true, priority: 'normal', data }));
  if (!msgs.length) return;
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(msgs),
  }).catch(() => {});
}
