import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBathroom, bathroomUsers } from './chores.ts';
import { allSupplies, buyTally, isKitchenSupply, parsePrice, pickBuyer, SUPPLY_NAMES, supplyIcon, supplyUsers, toiletRollId, type Supply } from './supplies.ts';

const chores = [...makeBathroom('Top floor', ['a', 'b']), ...makeBathroom('Ground floor', [])];
const members = [
  { uid: 'a', bathrooms: null }, { uid: 'b', bathrooms: ['Ground floor bathroom'] },
  { uid: 'c', bathrooms: ['Top floor bathroom', 'Ground floor bathroom'] }, { uid: 'd', bathrooms: [] as string[] },
];

test('people pick their own bathrooms; the admin list covers anyone who has not', () => {
  assert.deepEqual(bathroomUsers('Top floor bathroom', chores, members), ['a', 'c']);
  assert.deepEqual(bathroomUsers('Ground floor bathroom', chores, members), ['a', 'b', 'c']);
});

test('every bathroom gets toilet roll and hand soap; no bathrooms = one of each for the house', () => {
  const saved: Supply[] = [{ id: 'bin bags', name: 'Bin bags', group: null, status: 'ok', outAt: null, outByName: null, turnUid: null, turnName: null, buys: {}, spent: {}, last: null }];
  const list = allSupplies(saved, chores).filter((x) => !isKitchenSupply(x));
  assert.deepEqual(list.map((s) => `${s.name}|${s.group}`), ['Toilet roll|Top floor bathroom', 'Hand soap|Top floor bathroom', 'Toilet roll|Ground floor bathroom', 'Hand soap|Ground floor bathroom']);
  assert.equal(list[1].id, 'hand soap top floor bathroom');
  assert.equal(supplyIcon(list[1].id), 'hand soap');
  assert.equal(supplyIcon('toilet roll'), 'toilet roll');
  assert.equal(supplyIcon('bin bags'), 'bin bags');
  assert.equal(list[0].id, toiletRollId('Top floor bathroom'));
  assert.deepEqual(supplyUsers(list[0], chores, members), ['a', 'c']);
  const none = allSupplies([], []).filter((x) => !isKitchenSupply(x));
  assert.deepEqual(none.map((s) => [s.id, s.group]), [['toilet roll', null], ['hand soap', null]]);
  assert.deepEqual(supplyUsers(none[0], [], members), ['a', 'b', 'c', 'd']);
});

test('whoever has bought it least goes next, skipping people away', () => {
  const s = { buys: { a: 2, c: 1 }, spent: {}, last: null } as unknown as Supply;
  const ms = [{ uid: 'a' }, { uid: 'b', away: true }, { uid: 'c' }];
  assert.equal(pickBuyer(s, ['a', 'b', 'c'], ms)?.uid, 'c');
  const tie = { buys: { a: 1, c: 1 }, spent: { a: 300, c: 450 }, last: null } as unknown as Supply;
  assert.equal(pickBuyer(tie, ['a', 'c'], ms)?.uid, 'a');
  assert.equal(pickBuyer(s, ['b'], ms)?.uid, 'b');
  assert.equal(pickBuyer(s, [], ms), null);
});

test('prices and tally', () => {
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice('£4.5'), 450);
  assert.equal(parsePrice('3'), 300);
  assert.throws(() => parsePrice('abc'));
  assert.throws(() => parsePrice('60'));
  assert.equal(buyTally({ buys: { a: 1, b: 3, c: 0 } } as unknown as Supply, (u) => u.toUpperCase()), 'B 3 · A 1');
});

test('kitchen supplies: washing-up liquid and bin bags always, dishwasher tablets only with a dishwasher chore', () => {
  const kitchen = (cs: typeof chores) => allSupplies([], cs).filter(isKitchenSupply).map((x) => [x.id, x.name, x.group]);
  assert.deepEqual(kitchen(chores), [['washing-up liquid', 'Washing-up liquid', null], ['bin bags', 'Bin bags', null]]);
  const dish = [...chores, { key: 'emptying dishwasher', name: 'Emptying dishwasher', active: true, group: null }] as unknown as typeof chores;
  assert.deepEqual(kitchen(dish), [['washing-up liquid', 'Washing-up liquid', null], ['dishwasher tablets', 'Dishwasher tablets', null], ['bin bags', 'Bin bags', null]]);
  const off = [...chores, { key: 'emptying dishwasher', name: 'Emptying dishwasher', active: false, group: null }] as unknown as typeof chores;
  assert.equal(kitchen(off).length, 2);
  // Saved counts are kept, and kitchen supplies are shared by the whole house.
  const saved = [{ id: 'washing-up liquid', name: 'Washing-up liquid', group: null, status: 'out', outAt: 1, outByName: 'A', turnUid: 'b', turnName: 'B', buys: { a: 2 }, spent: {}, last: null }] as Supply[];
  const w = allSupplies(saved, chores).find(isKitchenSupply)!;
  assert.equal(w.status, 'out');
  assert.deepEqual(supplyUsers(w, chores, members), ['a', 'b', 'c', 'd']);
  assert.deepEqual(SUPPLY_NAMES, ['Toilet roll', 'Hand soap', 'Washing-up liquid', 'Dishwasher tablets', 'Bin bags']);
});
