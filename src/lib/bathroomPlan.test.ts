import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBathroom, makeChore } from './chores.ts';
import {
  applyBathroomPlan, bathroomChores, bathroomNames, bathroomNudge, draftsFromChores, newDraft,
  nextBathroomStep, prevBathroomStep, pruneBathroomPicks, resizeDrafts, roomOk, type BathroomDraft, type BathroomStep,
} from './bathroomPlan.ts';

const d = (name: string, over: Partial<BathroomDraft> = {}): BathroomDraft => ({ name, toilet: true, shower: true, sink: true, ...over });

test('a downstairs loo with toilet + sink gets no shower chore', () => {
  const list = bathroomChores([d('Downstairs loo', { shower: false })]);
  assert.deepEqual(list.map((c) => c.key), ['downstairs loo toilet', 'downstairs loo sink', 'downstairs loo whole']);
  assert.ok(list.every((c) => c.group === 'Downstairs loo'));
  const whole = list.find((c) => c.key.endsWith(' whole'))!;
  assert.equal(whole.name, 'Downstairs loo: Whole loo');
  assert.equal(whole.size, 2);
});

test('a full bathroom gets toilet, shower, sink and a 3-point whole clean (same keys as before)', () => {
  const list = bathroomChores([d('Top floor')]);
  assert.deepEqual(list.map((c) => c.key), makeBathroom('Top floor', []).map((c) => c.key));
  assert.equal(list.find((c) => c.key.endsWith(' whole'))!.size, 3);
});

test('one fixture only: no separate whole clean; no fixtures: nothing', () => {
  assert.deepEqual(bathroomChores([d('WC', { shower: false, sink: false })]).map((c) => c.key), ['wc toilet']);
  assert.deepEqual(bathroomChores([d('Main', { toilet: false, shower: false, sink: false })]), []);
});

test('names are unique and get "bathroom" added like before', () => {
  assert.deepEqual(bathroomNames([d('Bathroom'), d('Bathroom')]), ['Bathroom', 'Bathroom 2']);
  assert.deepEqual(bathroomNames([d('Main'), d('main '), d('Ensuite')]), ['Main bathroom', 'Main bathroom 2', 'Ensuite']);
  assert.deepEqual(bathroomNames([d('Bathroom 2'), d('Bathroom'), d('Bathroom')]), ['Bathroom 2', 'Bathroom', 'Bathroom 3']);
  const keys = bathroomChores([d('Bathroom'), d('Bathroom')]).map((c) => c.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('drafts round-trip from the saved chores', () => {
  const chores = [...makeBathroom('Top floor', []), ...makeBathroom('Ground floor toilet', [])];
  assert.deepEqual(draftsFromChores(chores), [
    { name: 'Top floor bathroom', toilet: true, shower: true, sink: true },
    { name: 'Ground floor toilet', toilet: true, shower: false, sink: true },
  ]);
});

test('resizing keeps the first ones and adds fresh ones with everything ticked', () => {
  const two = resizeDrafts([d('Main')], 2);
  assert.deepEqual(two, [d('Main'), newDraft()]);
  assert.deepEqual(newDraft(), { name: 'Bathroom', toilet: true, shower: true, sink: true });
  assert.deepEqual(resizeDrafts(two, 1), [d('Main')]);
});

test('saving keeps other chores and the chore objects of bathrooms that stay', () => {
  const bins = makeChore('Bins', 'Bins are full');
  const top = makeBathroom('Top floor', ['a']).map((c) => (c.key.endsWith(' sink') ? { ...c, active: false } : c));
  const ground = makeBathroom('Ground floor', []);
  const next = applyBathroomPlan([bins, ...top, ...ground], [d('Top floor bathroom', { shower: false })]);
  assert.equal(next[0], bins);
  assert.ok(!next.some((c) => c.group === 'Ground floor bathroom'));
  assert.ok(!next.some((c) => c.key === 'top floor bathroom shower'));
  const sink = next.find((c) => c.key === 'top floor bathroom sink')!;
  assert.equal(sink.active, false); // kept as it was
  assert.deepEqual(sink.users, ['a']);
  const whole = next.find((c) => c.key === 'top floor bathroom whole')!;
  assert.equal(whole.size, 2); // fewer fixtures → whole clean worth less
  assert.equal(whole.name, 'Top floor bathroom: Whole loo');
});

test('a new bathroom whose chore key clashes with an existing chore is not doubled up', () => {
  const custom = makeChore('Bathroom toilet', 'x');
  const next = applyBathroomPlan([custom], [d('Bathroom')]);
  assert.equal(next.filter((c) => c.key === 'bathroom toilet').length, 1);
});

test('shrinking from 3 bathrooms to 2 removes the dropped one from everyone\'s picks', () => {
  const members = [
    { uid: 'a', bathrooms: ['A', 'C'] },
    { uid: 'b', bathrooms: ['C'] },
    { uid: 'c', bathrooms: null },
    { uid: 'd', bathrooms: ['A', 'B'] },
  ];
  assert.deepEqual(pruneBathroomPicks(members, ['A', 'B']), { a: ['A'], b: null });
  assert.deepEqual(pruneBathroomPicks(members, ['A', 'B', 'C']), {});
});

test('home nudge for the admin: one name, or how many', () => {
  const m = (uid: string, username: string, bathrooms: string[] | null) => ({ uid, username, bathrooms });
  const me = m('me', 'Admin', null);
  assert.equal(bathroomNudge([me, m('s', 'Sam', null), m('j', 'Jo', ['A'])], 'me', 2), 'Sam joined. Which bathroom do they use?');
  assert.equal(bathroomNudge([me, m('s', 'Sam', null), m('k', 'Kit', null)], 'me', 2), '2 housemates haven\'t got a bathroom yet');
  assert.equal(bathroomNudge([me, m('s', 'Sam', null)], 'me', 1), null);
  assert.equal(bathroomNudge([me, m('j', 'Jo', ['A'])], 'me', 3), null);
});

test('steps: how many → each bathroom → who uses which (Settings, 2+ only); Back goes one step', () => {
  const s = (step: BathroomStep) => step;
  assert.deepEqual(nextBathroomStep(s({ kind: 'count' }), 2, true), { kind: 'room', i: 0 });
  assert.deepEqual(nextBathroomStep(s({ kind: 'room', i: 0 }), 2, true), { kind: 'room', i: 1 });
  assert.deepEqual(nextBathroomStep(s({ kind: 'room', i: 1 }), 2, true), { kind: 'people' });
  assert.equal(nextBathroomStep(s({ kind: 'room', i: 1 }), 2, false), null); // house setup: save here
  assert.equal(nextBathroomStep(s({ kind: 'room', i: 0 }), 1, true), null); // one bathroom: everyone uses it
  assert.equal(nextBathroomStep(s({ kind: 'people' }), 2, true), null);
  assert.deepEqual(prevBathroomStep(s({ kind: 'people' }), 3), { kind: 'room', i: 2 });
  assert.deepEqual(prevBathroomStep(s({ kind: 'room', i: 1 }), 3), { kind: 'room', i: 0 });
  assert.deepEqual(prevBathroomStep(s({ kind: 'room', i: 0 }), 3), { kind: 'count' });
  assert.equal(prevBathroomStep(s({ kind: 'count' }), 3), null); // leaves the wizard
});

test('a bathroom step can continue with a name and at least one thing to clean', () => {
  assert.equal(roomOk(d('Main')), true);
  assert.equal(roomOk(d(' ')), false);
  assert.equal(roomOk(d('Main', { toilet: false, shower: false, sink: false })), false);
});
