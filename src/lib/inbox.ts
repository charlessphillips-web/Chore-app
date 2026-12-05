/**
 * The bell's list: recent things that happened to you, newest first. Built
 * from what the app already has (your turns, checks, reactions, deals,
 * bonuses), so it works without the server storing every notification.
 */
import { supplyUrl } from './supplies.ts';
import { needsCheckBy } from './review.ts';
import { formatPrice } from './money.ts';

export type InboxKind = 'turn' | 'nudge' | 'redo' | 'check' | 'checked' | 'reaction' | 'money' | 'bonus' | 'buy';

export interface InboxItem {
  id: string;
  kind: InboxKind;
  at: number;
  title: string;
  body?: string;
  /** Where tapping it goes. */
  url: string;
  /** Needs you to do something (shown first in its colour). */
  action?: boolean;
}

interface Log {
  id: string; choreKey: string; choreName: string; userId: string; username: string; at: number;
  status: 'pending' | 'verified' | 'rejected'; checks?: string[] | null; checkNames?: string[] | null;
  reviewedByName?: string | null; rejectReason?: string | null; reactions?: Record<string, string> | null;
  creditTo?: string | null;
  points?: number; with?: string[] | null; withClaimed?: string[] | null;
}
interface Req {
  id: string; choreKey: string; choreName: string; needs: string; kind: 'needs' | 'redo'; reason: string | null;
  requestedBy: string; requestedByName: string; assignedTo: string; createdAt: number; lastNudgedAt: number | null;
}
interface Offer {
  id: string; choreName: string; fromUid: string; fromName: string; price: number; agreedPrice: number | null;
  status: 'open' | 'agreed' | 'done' | 'cancelled'; doerUid: string | null; doerName: string | null; paid: boolean; createdAt: number;
}
interface Bonus { id: string; to: string; byName: string; points: number; reason: string; at: number }
interface SupplyLite { id: string; name: string; group: string | null; status: 'ok' | 'out'; outAt: number | null; outByName: string | null; turnUid: string | null }

const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const chore = (key: string) => `/chore/${encodeURIComponent(key)}`;
/** Only the last 2 weeks. */
export const INBOX_DAYS = 14;

export function inboxItems(o: {
  uid: string; now: number; logs: Log[]; requests: Req[]; offers: Offer[]; bonuses: Bonus[]; supplies?: SupplyLite[];
  nameOf: (uid: string) => string;
}): InboxItem[] {
  const { uid, now } = o;
  const out: InboxItem[] = [];
  for (const r of o.requests) {
    if (r.assignedTo !== uid) continue;
    if (r.kind === 'redo') {
      out.push({ id: `r${r.id}`, kind: 'redo', at: r.createdAt, title: `Redo: ${lower(r.choreName)}`, body: r.reason ?? undefined, url: chore(r.choreKey), action: true });
    } else {
      out.push({
        id: `r${r.id}`, kind: 'turn', at: r.createdAt, title: `Your turn: ${lower(r.needs)}`,
        body: r.requestedBy === uid ? undefined : `${r.requestedByName} flagged it`, url: chore(r.choreKey), action: true,
      });
    }
    if (r.lastNudgedAt) out.push({ id: `n${r.id}`, kind: 'nudge', at: r.lastNudgedAt, title: `You got a nudge: ${lower(r.needs)}`, url: chore(r.choreKey), action: true });
  }
  for (const l of o.logs) {
    if (l.userId === uid) {
      if (l.status === 'rejected') {
        out.push({ id: `x${l.id}`, kind: 'redo', at: l.at, title: `Sent back: ${lower(l.choreName)}`, body: [l.rejectReason, l.reviewedByName && `(${l.reviewedByName})`].filter(Boolean).join(' '), url: `/photo/${l.id}` });
      } else {
        const names = (l.checkNames ?? []).filter((_, i) => (l.checks ?? [])[i] !== uid);
        if (names.length) out.push({ id: `c${l.id}`, kind: 'checked', at: l.at, title: `${names.join(' and ')} checked your ${lower(l.choreName)}`, url: `/photo/${l.id}` });
      }
      const reacts = Object.entries(l.reactions ?? {}).filter(([who]) => who !== uid);
      if (reacts.length) {
        const who = reacts.map(([w]) => o.nameOf(w));
        out.push({
          id: `e${l.id}`, kind: 'reaction', at: l.at,
          title: `${who.length > 2 ? `${who[0]} and ${who.length - 1} others` : who.join(' and ')} reacted ${reacts.map(([, e]) => e).join('')}`,
          body: `To your ${lower(l.choreName)}`, url: '/house',
        });
      }
    } else {
      if ((l.with ?? []).includes(uid) && !(l.withClaimed ?? []).includes(uid) && l.status !== 'rejected') {
        out.push({ id: `h${l.id}`, kind: 'checked', at: l.at, title: `${l.username} says you did ${lower(l.choreName)} together`, body: 'Claim your points on Home', url: '/home', action: true });
      }
      if (l.creditTo === uid) out.push({ id: `d${l.id}`, kind: 'checked', at: l.at, title: `${l.username} did your ${lower(l.choreName)}`, url: `/photo/${l.id}` });
      if (needsCheckBy(l, uid, now)) out.push({ id: `k${l.id}`, kind: 'check', at: l.at, title: `${l.username}: ${lower(l.choreName)}`, body: 'Check the photo', url: `/photo/${l.id}`, action: true });
    }
  }
  for (const f of o.offers) {
    const price = formatPrice(f.agreedPrice ?? f.price);
    const url = `/offer/${f.id}`;
    if (f.status === 'open' && f.fromUid !== uid) out.push({ id: `o${f.id}`, kind: 'money', at: f.createdAt, title: `${price} to do ${lower(f.choreName)}`, body: `From ${f.fromName}`, url });
    if (f.status === 'agreed' && f.fromUid === uid && f.doerName) out.push({ id: `o${f.id}`, kind: 'money', at: f.createdAt, title: `${f.doerName}'s doing your ${lower(f.choreName)}`, body: `For ${price}`, url });
    if (f.status === 'done' && !f.paid && f.fromUid === uid) out.push({ id: `o${f.id}`, kind: 'money', at: f.createdAt, title: `Pay ${f.doerName ?? 'them'} ${price}`, body: `For ${lower(f.choreName)}`, url, action: true });
    if (f.status === 'done' && !f.paid && f.doerUid === uid) out.push({ id: `o${f.id}`, kind: 'money', at: f.createdAt, title: `${f.fromName} owes you ${price}`, body: `For ${lower(f.choreName)}`, url });
  }
  for (const b of o.bonuses) {
    if (b.to === uid) out.push({ id: `b${b.id}`, kind: 'bonus', at: b.at, title: `+${b.points} bonus points`, body: [b.reason, `from ${b.byName}`].filter(Boolean).join(', '), url: '/house' });
  }
  for (const s of o.supplies ?? []) {
    if (s.status === 'out' && s.turnUid === uid) {
      out.push({ id: `s${s.id}`, kind: 'buy', at: s.outAt ?? now, title: `Your turn to buy ${lower(s.name)}`, body: [s.group, s.outByName && `${s.outByName} says we're out`].filter(Boolean).join(' · '), url: supplyUrl(s.id), action: true });
    }
  }
  const since = now - INBOX_DAYS * 86_400_000;
  return out.filter((i) => i.at >= since || i.action).sort((a, b) => b.at - a.at);
}

/** How many are newer than when you last opened the bell. */
export const unseenCount = (items: InboxItem[], seenAt: number) => items.filter((i) => i.at > seenAt).length;
