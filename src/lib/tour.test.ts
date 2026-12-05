import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOUR_STEPS, nextIndex, tourKey } from './tour.ts';

test('tour steps are in order', () => {
  assert.equal(TOUR_STEPS.length, 7);
  assert.deepEqual(
    TOUR_STEPS.map((s) => s.target),
    ['chore-tile', 'tab-checks', 'tab-leaderboard', 'tab-pay', 'tab-house', 'bell', 'avatar'],
  );
});

test('nextIndex skips targets that are not present', () => {
  assert.equal(nextIndex(-1, new Set()), 0);
  assert.equal(nextIndex(-1, new Set(['chore-tile'])), 1);
  assert.equal(nextIndex(6, new Set()), 7);
});

test('tourKey is per user', () => {
  assert.equal(tourKey('u1'), 'tour-done:u1');
});
