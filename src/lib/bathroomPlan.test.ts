import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBathroom, makeChore } from './chores.ts';
import {
  applyBathroomPlan, bathroomChores, bathroomNames, bathroomNudge, draftsFromChores, newDraft,
  bathroomChanges, bathroomPicksAfter, bathroomsChanged, everyBathroom, nextBathroomStep, savedPicks, pickedIndices, prevBathroomStep, resizeDrafts, roomOk,
  type BathroomDraft, type BathroomStep,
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
    { name: 'Top floor bathroom', from: 'Top floor bathroom', toilet: true, shower: true, sink: true },
    { name: 'Ground floor toilet', from: 'Ground floor toilet', toilet: true, shower: false, sink: true },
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
  const next = applyBathroomPlan([bins, ...top, ...ground], [d('Top floor bathroom', { shower: false, from: 'Top floor bathroom' })]);
  assert.equal(next[0], bins);
  assert.ok(!next.some((c) => c.group === 'Ground floor bathroom'));
  assert.ok(!next.some((c) => c.key === 'top floor bathroom shower'));
  const sink = next.find((c) => c.key === 'top floor bathroom sink')!;
  assert.equal(sink.active, false); // kept as it was
  assert.deepEqual(sink.users, []); // the old admin list is gone: people's own picks say who uses it
  const whole = next.find((c) => c.key === 'top floor bathroom whole')!;
  assert.equal(whole.size, 2); // fewer fixtures → whole clean worth less
  assert.equal(whole.name, 'Top floor bathroom: Whole loo');
});

test('a new bathroom whose chore key clashes with an existing chore gets its own key', () => {
  const custom = makeChore('Bathroom toilet', 'x');
  const next = applyBathroomPlan([custom], [d('Bathroom')]);
  assert.equal(next[0], custom);
  const keys = next.map((c) => c.key);
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.includes('bathroom 2 toilet'));
});

test('renaming a bathroom keeps its chore keys (turn counts) and moves the chores to the new name', () => {
  const chores = makeBathroom('Bathroom', []);
  const [draft] = draftsFromChores(chores);
  const next = applyBathroomPlan(chores, [{ ...draft, name: 'Main' }]);
  assert.deepEqual(next.map((c) => c.key), chores.map((c) => c.key));
  assert.ok(next.every((c) => c.group === 'Main bathroom' && c.name.startsWith('Main bathroom: ') && c.needs.startsWith('Main bathroom: ')));
  assert.deepEqual(draftsFromChores(next), [{ name: 'Main bathroom', from: 'Main bathroom', toilet: true, shower: true, sink: true }]);
});

test('renaming one and adding a new one with the old name: the renamed one keeps the old keys', () => {
  const chores = makeBathroom('Bathroom', []);
  const [draft] = draftsFromChores(chores);
  const next = applyBathroomPlan(chores, [{ ...draft, name: 'Main' }, d('Bathroom')]);
  assert.equal(next.find((c) => c.key === 'bathroom toilet')!.group, 'Main bathroom');
  assert.equal(next.find((c) => c.key === 'bathroom 2 toilet')!.group, 'Bathroom');
  const keys = next.map((c) => c.key);
  assert.equal(new Set(keys).size, keys.length);
});

test('renaming keeps people\'s picks; the confirm lists renames and removals', () => {
  const chores = [...makeBathroom('A', []), ...makeBathroom('B', []), ...makeBathroom('C', [])];
  const drafts = draftsFromChores(chores);
  const plan = [{ ...drafts[0], name: 'Upstairs' }, drafts[1]]; // A renamed, C dropped
  const members = [
    { uid: 'a', bathrooms: ['A bathroom'] },
    { uid: 'b', bathrooms: ['B bathroom', 'C bathroom'] },
    { uid: 'c', bathrooms: null },
  ];
  assert.deepEqual(bathroomPicksAfter(members, plan), { a: ['Upstairs bathroom'], b: ['B bathroom'] });
  assert.deepEqual(bathroomChanges(chores, plan), { removed: ['C bathroom'], renamed: [{ from: 'A bathroom', to: 'Upstairs bathroom' }] });
});

test('shrinking from 3 bathrooms to 2 removes the dropped one from everyone\'s picks', () => {
  const drafts = draftsFromChores([...makeBathroom('A', []), ...makeBathroom('B', []), ...makeBathroom('C', [])]);
  const members = [
    { uid: 'a', bathrooms: ['A bathroom', 'C bathroom'] },
    { uid: 'b', bathrooms: ['C bathroom'] },
    { uid: 'c', bathrooms: null },
    { uid: 'd', bathrooms: ['A bathroom', 'B bathroom'] },
  ];
  assert.deepEqual(bathroomPicksAfter(members, resizeDrafts(drafts, 2)), { a: ['A bathroom'], b: null });
  assert.deepEqual(bathroomPicksAfter(members, drafts), {});
});

test('who uses which: only people the admin changed are saved; nobody ticked = uses all (null), never []', () => {
  // An older house: the admin's base list said only "a" uses the top floor.
  const chores = [...makeBathroom('Top floor', ['a']), ...makeBathroom('Ground floor', [])];
  const drafts = draftsFromChores(chores);
  const members = [{ uid: 'a', bathrooms: null }, { uid: 'b', bathrooms: null }, { uid: 'c', bathrooms: ['Top floor bathroom'] }];
  assert.equal(pickedIndices(members[1].bathrooms, drafts), null);
  assert.deepEqual(pickedIndices(members[2].bathrooms, drafts), [0]);
  assert.deepEqual(bathroomPicksAfter(members, drafts), {}); // untouched: nothing written
  assert.deepEqual(bathroomPicksAfter(members, drafts, { b: [1], c: [] }), { b: ['Ground floor bathroom'], c: null });
  assert.ok(applyBathroomPlan(chores, drafts).every((c) => (c.users ?? []).length === 0)); // base list cleared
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

test('older houses: someone on the admin\'s old "who uses it" list counts as having picked those bathrooms', () => {
  // Old lists: only a and b use the top floor; nobody listed on the ground floor (= everyone).
  const chores = [...makeBathroom('Top floor', ['a', 'b']), ...makeBathroom('Ground floor', []), ...makeBathroom('Attic', ['a'])];
  const drafts = draftsFromChores(chores);
  const members = [{ uid: 'a', bathrooms: null }, { uid: 'b', bathrooms: null }, { uid: 'c', bathrooms: null }, { uid: 'd', bathrooms: ['Attic bathroom'] }];
  // Shown ticked in step 3: the bathrooms they used under the old lists.
  assert.deepEqual(savedPicks(members[0], chores), ['Top floor bathroom', 'Ground floor bathroom', 'Attic bathroom']);
  assert.deepEqual(pickedIndices(savedPicks(members[1], chores), drafts), [0, 1]);
  assert.equal(savedPicks(members[2], chores), null); // on no list: not picked, uses all
  assert.deepEqual(savedPicks(members[3], chores), ['Attic bathroom']); // own picks win
  // Saving clears the old lists, so their lists become their own picks.
  assert.deepEqual(bathroomPicksAfter(members, drafts, {}, chores), {
    a: ['Top floor bathroom', 'Ground floor bathroom', 'Attic bathroom'],
    b: ['Top floor bathroom', 'Ground floor bathroom'],
  });
  // Step 3 edits still win.
  assert.deepEqual(bathroomPicksAfter(members, drafts, { a: [1] }, chores), { a: ['Ground floor bathroom'], b: ['Top floor bathroom', 'Ground floor bathroom'] });
});

test('older houses: a renamed bathroom maps the old list to its new name; a removed one drops off', () => {
  const chores = [...makeBathroom('Top floor', ['a']), ...makeBathroom('Ground floor', ['a', 'b'])];
  const drafts = draftsFromChores(chores);
  const plan = [{ ...drafts[0], name: 'Loft' }]; // top floor renamed, ground floor removed
  const members = [{ uid: 'a', bathrooms: null }, { uid: 'b', bathrooms: null }];
  assert.deepEqual(bathroomPicksAfter(members, plan, {}, chores), { a: ['Loft bathroom'] }); // b: nothing left → stays null
});

test('"Uses all" picks every bathroom, which clears the nudge; never-touched people stay null', () => {
  const chores = [...makeBathroom('A', []), ...makeBathroom('B', [])];
  const drafts = draftsFromChores(chores);
  assert.deepEqual(everyBathroom(drafts.length), [0, 1]);
  const members = [{ uid: 'me', username: 'Admin', bathrooms: ['A bathroom'] }, { uid: 's', username: 'Sam', bathrooms: null }, { uid: 'k', username: 'Kit', bathrooms: null }];
  const picks: Record<string, string[] | null> = bathroomPicksAfter(members, drafts, { s: everyBathroom(drafts.length) }, chores);
  assert.deepEqual({ ...picks }, { s: ['A bathroom', 'B bathroom'] });
  const after = members.map((m) => (m.uid in picks ? { ...m, bathrooms: picks[m.uid] } : m));
  assert.equal(bathroomNudge(after, 'me', 2), 'Kit joined. Which bathroom do they use?');
  assert.equal(bathroomNudge(after.filter((m) => m.uid !== 'k'), 'me', 2), null);
});

test('unsaved bathroom answers: anything typed or picked counts as a change', () => {
  assert.equal(bathroomsChanged([], [], {}), false);
  assert.equal(bathroomsChanged([], [newDraft()], {}), true);
  const chores = [...makeBathroom('A', [])];
  const drafts = draftsFromChores(chores);
  assert.equal(bathroomsChanged(chores, drafts, {}), false);
  assert.equal(bathroomsChanged(chores, [{ ...drafts[0], shower: false }], {}), true);
  assert.equal(bathroomsChanged(chores, drafts, { a: [0] }), true);
});
