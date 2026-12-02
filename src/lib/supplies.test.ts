import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBathroom, bathroomUsers } from './chores.ts';
import { allSupplies, buyTally, parsePrice, pickBuyer, supplyUsers, toiletRollId, type Supply } from './supplies.ts';

const chores = [...makeBathroom('Top floor', ['a', 'b']), ...makeBathroom('Ground floor', [])];
const members = [
  { uid: 'a', bathrooms: null }, { uid: 'b', bathrooms: ['Ground floor bathroom'] },
  { uid: 'c', bathrooms: ['Top floor bathroom', 'Ground floor bathroom'] }, { uid: 'd', bathrooms: [] as string[] },
];

test('people pick their own bathrooms; the admin list covers anyone who has not', () => {
  assert.deepEqual(bathroomUsers('Top floor bathroom', chores, members), ['a', 'c']);
  assert.deepEqual(bathroomUsers('Ground floor bathroom', chores, members), ['a', 'b', 'c']);
});

test('every bathroom gets a toilet roll; no bathrooms = one for the house', () => {
  const saved: Supply[] = [{ id: 'bin bags', name: 'Bin bags', group: null, status: 'ok', outAt: null, outByName: null, turnUid: null, turnName: null, buys: {}, spent: {}, last: null }];
  const list = allSupplies(saved, chores);
  assert.deepEqual(list.map((s) => `${s.name}|${s.group}`), ['Toilet roll|Top floor bathroom', 'Toilet roll|Ground floor bathroom']);
  assert.equal(list[0].id, toiletRollId('Top floor bathroom'));
  assert.deepEqual(supplyUsers(list[0], chores, members), ['a', 'c']);
  const none = allSupplies([], []);
  assert.deepEqual(none.map((s) => [s.id, s.group]), [['toilet roll', null]]);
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
