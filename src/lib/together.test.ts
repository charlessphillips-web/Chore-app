import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canClaim, namesList, pointsLabel, shareOf } from './together.ts';

test('points are shared in halves, at least half each', () => {
  assert.equal(shareOf(3, 1), 3);
  assert.equal(shareOf(3, 2), 1.5);
  assert.equal(shareOf(2, 2), 1);
  assert.equal(shareOf(1, 2), 0.5);
  assert.equal(shareOf(3, 3), 1);
  assert.equal(shareOf(2, 3), 0.5);
  assert.equal(shareOf(1, 4), 0.5);
  assert.equal(shareOf(3, 4), 1);
});

test('labels', () => {
  assert.equal(pointsLabel(1), '1 point');
  assert.equal(pointsLabel(1.5), '1.5 points');
  assert.equal(namesList(['Sam', 'Maya', 'Cam']), 'Sam, Maya and Cam');
  assert.equal(namesList(['Sam']), 'Sam');
});

test('only named helpers claim, once, this period, not sent back', () => {
  const log = { with: ['a', 'b'], withClaimed: ['a'], status: 'pending', period: 'p1' };
  assert.equal(canClaim(log, 'b', 'p1'), true);
  assert.equal(canClaim(log, 'a', 'p1'), false);
  assert.equal(canClaim(log, 'c', 'p1'), false);
  assert.equal(canClaim(log, 'b', 'p2'), false);
  assert.equal(canClaim({ ...log, status: 'rejected' }, 'b', 'p1'), false);
});
