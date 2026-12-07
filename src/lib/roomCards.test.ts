import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomCard, roomStatus, startsOpen, HOME_ROOMS } from './roomCards.ts';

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

test('kitchen supplies sit straight under the kitchen', () => {
  assert.deepEqual(HOME_ROOMS, ['Kitchen', 'Kitchen supplies', 'Living room', 'Bathrooms', 'Outside', 'Other']);
});

test('room status: your turn first, in purple', () => {
  assert.deepEqual(roomStatus('Kitchen', [t(true), t(false, true)]), { text: '1 for you', tone: 'you' });
  assert.deepEqual(roomStatus('Kitchen', [t(false, true), t(false, true)]), { text: '2 for you', tone: 'you' });
});

test('room status: things that need doing, in orange', () => {
  assert.deepEqual(roomStatus('Kitchen', [t(true), t(false)]), { text: '1 needs doing', tone: 'warn' });
  assert.deepEqual(roomStatus('Outside', [t(true), t(true)]), { text: '2 need doing', tone: 'warn' });
  assert.deepEqual(roomStatus('Kitchen supplies', [t(true)]), { text: '1 run out', tone: 'warn' });
});

test('room status: all done, in green', () => {
  assert.deepEqual(roomStatus('Living room', [t(false)]), { text: 'all done ✓', tone: 'ok' });
  assert.deepEqual(roomStatus('Kitchen supplies', [t(false)]), { text: 'all stocked ✓', tone: 'ok' });
});

test('a room starts open only when it is your turn there', () => {
  assert.equal(startsOpen([t(false), t(false, true)]), true);
  assert.equal(startsOpen([t(true), t(false)]), false);
});
