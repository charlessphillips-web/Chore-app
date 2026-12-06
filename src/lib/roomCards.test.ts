import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomCard, roomFromSlug, roomSlug, HOME_ROOMS } from './roomCards.ts';

const t = (warn: boolean, mine = false) => ({ warn, mine });

test('a room with chores that need doing is an alert', () => {
  assert.deepEqual(roomCard('Kitchen', [t(true), t(false), t(false)]), { title: 'Kitchen', line: '3 chores · 1 needs doing', alert: true });
  assert.equal(roomCard('Kitchen', [t(true), t(true), t(false)]).line, '3 chores · 2 need doing');
});

test('a room with every chore done says so', () => {
  assert.deepEqual(roomCard('Living room', [t(false), t(false)]), { title: 'Living room', line: '2 chores · all done ✓', alert: false });
});

test('one chore is singular', () => {
  assert.equal(roomCard('Outside', [t(false)]).line, '1 chore · all done ✓');
});

test('your turn counts as needing doing', () => {
  assert.deepEqual(roomCard('Kitchen', [t(false, true), t(false)]), { title: 'Kitchen', line: '2 chores · 1 needs doing', alert: true });
});

test('kitchen supplies count items, not chores', () => {
  assert.equal(roomCard('Kitchen supplies', [t(false), t(false)]).line, '2 items · all stocked ✓');
  assert.equal(roomCard('Kitchen supplies', [t(true)]).line, '1 item · 1 run out');
});

test('room slugs go there and back', () => {
  assert.equal(roomSlug('Living room'), 'living-room');
  assert.equal(roomSlug('Kitchen supplies'), 'supplies');
  for (const r of HOME_ROOMS) assert.equal(roomFromSlug(roomSlug(r)), r);
  assert.equal(roomFromSlug('Living room'), undefined);
  assert.equal(roomFromSlug('nope'), undefined);
  assert.equal(roomFromSlug(undefined), undefined);
});

test('kitchen supplies sit straight under the kitchen', () => {
  assert.deepEqual(HOME_ROOMS, ['Kitchen', 'Kitchen supplies', 'Living room', 'Bathrooms', 'Outside', 'Other']);
});
