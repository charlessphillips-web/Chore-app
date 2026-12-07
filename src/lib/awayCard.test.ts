import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awayCardText } from './awayCard.ts';

const DAY = 86_400_000;
const now = new Date(2026, 11, 6, 12).getTime();

test('awayCardText: no trip', () => {
  assert.deepEqual(awayCardText(null, now), { title: '✈️ Away?', sub: 'Pause turns', on: false });
});

test('awayCardText: away now shows the last day away', () => {
  const trip = { from: now - DAY, until: new Date(2027, 0, 9).getTime() };
  assert.deepEqual(awayCardText(trip, now), { title: '✈️ Away', sub: 'till 8 Jan', on: true });
});

test('awayCardText: future trip shows when it starts', () => {
  const trip = { from: new Date(2026, 11, 20).getTime(), until: new Date(2026, 11, 22).getTime() };
  assert.deepEqual(awayCardText(trip, now), { title: '✈️ Trip', sub: 'from 20 Dec', on: false });
});
