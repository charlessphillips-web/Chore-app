import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inboxItems, unseenCount } from './inbox.ts';

const now = 1_000 * 86_400_000;
const h = 3_600_000;
const log = (over: object) => ({
  id: 'L', choreKey: 'bins', choreName: 'Bins', userId: 'me', username: 'Me', at: now - h, status: 'pending' as const,
  checks: [], checkNames: [], reactions: {}, ...over,
});
const base = { uid: 'me', now, logs: [], requests: [], offers: [], bonuses: [], nameOf: (u: string) => ({ s: 'Sam', f: 'Fillip' } as Record<string, string>)[u] ?? u };

test('your turn, nudge and redo', () => {
  const items = inboxItems({ ...base, requests: [
    { id: '1', choreKey: 'bins', choreName: 'Bins', needs: 'Bins are full', kind: 'needs', reason: null, requestedBy: 's', requestedByName: 'Sam', assignedTo: 'me', createdAt: now - 3 * h, lastNudgedAt: now - h },
    { id: '2', choreKey: 'oven', choreName: 'Cleaning oven', needs: 'Oven', kind: 'redo', reason: 'Still greasy', requestedBy: 's', requestedByName: 'Sam', assignedTo: 'me', createdAt: now - 2 * h, lastNudgedAt: null },
    { id: '3', choreKey: 'sink', choreName: 'Sink', needs: 'Sink', kind: 'needs', reason: null, requestedBy: 's', requestedByName: 'Sam', assignedTo: 'f', createdAt: now, lastNudgedAt: null },
  ] });
  assert.deepEqual(items.map((i) => i.title), ['You got a nudge: bins are full', 'Redo: cleaning oven', 'Your turn: bins are full']);
  assert.equal(items[2].body, 'Sam flagged it');
});

test('checks, reactions, sent back, photos to check', () => {
  const items = inboxItems({ ...base, logs: [
    log({ id: 'a', status: 'verified', checks: ['s'], checkNames: ['Sam'], reactions: { s: '🔥', f: '👏' } }),
    log({ id: 'b', status: 'rejected', rejectReason: 'Still full', reviewedByName: 'Fillip', at: now - 2 * h }),
    log({ id: 'c', userId: 'f', username: 'Fillip', choreName: 'Hoovering', at: now - 3 * h }),
  ] });
  const t = items.map((i) => i.title);
  assert.ok(t.includes('Sam checked your bins'));
  assert.ok(t.includes('Sam and Fillip reacted 🔥👏'));
  assert.ok(t.includes('Sent back: bins'));
  assert.ok(t.includes('Fillip: hoovering'));
});

test('money and bonuses', () => {
  const offer = { id: 'o', choreName: 'Bins', fromUid: 'f', fromName: 'Fillip', price: 300, agreedPrice: null, status: 'open' as const, doerUid: null, doerName: null, paid: false, createdAt: now - h };
  const items = inboxItems({ ...base,
    offers: [offer, { ...offer, id: 'p', status: 'done', doerUid: 'me', doerName: 'Me', agreedPrice: 500 }],
    bonuses: [{ id: 'b', to: 'me', byName: 'Cam', points: 10, reason: 'Before the app', at: now - 5 * h }],
  });
  assert.deepEqual(items.map((i) => i.title), ['£3 to do bins', 'Fillip owes you £5', '+10 bonus points']);
});

test('old things drop off unless they still need you', () => {
  const items = inboxItems({ ...base, logs: [log({ id: 'old', status: 'verified', checks: ['s'], checkNames: ['Sam'], at: now - 20 * 86_400_000 })] });
  assert.equal(items.length, 0);
  assert.equal(unseenCount([{ id: 'x', kind: 'bonus', at: 5, title: '', url: '' }], 4), 1);
});

test('your turn to buy', () => {
  const items = inboxItems({ ...base, supplies: [
    { id: 't', name: 'Toilet roll', group: 'Top floor bathroom', status: 'out', outAt: now - h, outByName: 'Sam', turnUid: 'me' },
    { id: 'b', name: 'Bin bags', group: null, status: 'out', outAt: now - h, outByName: 'Sam', turnUid: 'f' },
  ] });
  assert.deepEqual(items.map((i) => [i.title, i.body]), [['Your turn to buy toilet roll', "Top floor bathroom · Sam says we're out"]]);
});

test('did it together: claim once', () => {
  const items = inboxItems({ ...base, logs: [
    log({ id: 'w', userId: 's', username: 'Sam', choreName: 'Hoovering', with: ['me'], withClaimed: [] }),
    log({ id: 'x', userId: 's', username: 'Sam', choreName: 'Sink', with: ['me'], withClaimed: ['me'], status: 'verified' }),
  ] });
  assert.ok(items.some((i) => i.title === 'Sam says you did hoovering together'));
  assert.ok(!items.some((i) => i.title.includes('sink together')));
});
