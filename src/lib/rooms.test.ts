import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agoShort, isStale, roomOf, shortName } from './rooms.ts';

test('built-in chores land in the right room', () => {
  assert.equal(roomOf({ key: 'bins' }), 'Kitchen');
  assert.equal(roomOf({ key: 'cleaning kitchen surfaces' }), 'Kitchen');
  assert.equal(roomOf({ key: 'emptying dishwasher' }), 'Kitchen');
  assert.equal(roomOf({ key: 'cleaning sink' }), 'Kitchen');
  assert.equal(roomOf({ key: 'cleaning oven' }), 'Kitchen');
  assert.equal(roomOf({ key: 'hoovering' }), 'Living room');
  assert.equal(roomOf({ key: 'tidying sitting room' }), 'Living room');
  assert.equal(roomOf({ key: 'taking big bins out on bin days' }), 'Outside');
  assert.equal(roomOf({ key: 'top floor toilet', group: 'Top floor' }), 'Bathrooms');
  assert.equal(roomOf({ key: 'watering plants' }), 'Other');
  assert.equal(roomOf({ key: 'mowing the lawn' }), 'Outside');
});

test('short tile names', () => {
  assert.equal(shortName({ key: 'cleaning kitchen surfaces', name: 'Cleaning kitchen surfaces' }), 'Surfaces');
  assert.equal(shortName({ key: 'emptying dishwasher', name: 'Emptying dishwasher' }), 'Dishwasher');
  assert.equal(shortName({ key: 'hoovering', name: 'Hoovering' }), 'Hoovering');
  assert.equal(shortName({ key: 'bins', name: 'Bins' }), 'Bins');
  assert.equal(shortName({ key: 'taking big bins out on bin days', name: 'Taking big bins out on bin days' }), 'Big bins');
  assert.equal(shortName({ key: 'mowing the lawn', name: 'Mowing the lawn' }), 'Mowing the lawn');
});

test('ago and stale', () => {
  const now = 100 * 86_400_000;
  assert.equal(agoShort(now - 2 * 3_600_000, now), '2h ago');
  assert.equal(agoShort(now - 30 * 3_600_000, now), 'yesterday');
  assert.equal(agoShort(now - 4 * 86_400_000, now), '4 days ago');
  assert.equal(agoShort(now - 21 * 86_400_000, now), '3 weeks ago');
  assert.equal(isStale(now - 13 * 86_400_000, now), false);
  assert.equal(isStale(now - 15 * 86_400_000, now), true);
});

test('kitchen words dropped under Kitchen, first letter capital', () => {
  assert.equal(shortName({ key: 'putting kitchen stuff away', name: 'Putting kitchen stuff away' }), 'Putting stuff away');
  assert.equal(shortName({ key: 'kitchen floor', name: 'kitchen floor' }), 'Kitchen floor');
  assert.equal(shortName({ key: 'hoovering', name: 'hoovering' }), 'Hoovering');
});
