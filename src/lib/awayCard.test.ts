import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awayCardText } from './awayCard.ts';
import { awayLabel } from './away.ts';

const DAY = 86_400_000;
const now = new Date(2026, 11, 6, 12).getTime();

test('awayCardText: no trip', () => {
  assert.deepEqual(awayCardText(null, now), { title: '✈️ Going away?', sub: "Pause your turns while you're gone", on: false });
});

test('awayCardText: away now', () => {
  const trip = { from: now - DAY, until: new Date(2027, 0, 9).getTime() };
  assert.deepEqual(awayCardText(trip, now), { title: `✈️ Away till ${awayLabel(trip)}`, sub: 'Your turns are paused · tap to change', on: true });
  assert.match(awayCardText(trip, now).title, /8 Jan/);
});

test('awayCardText: future trip', () => {
  const trip = { from: new Date(2026, 11, 20).getTime(), until: new Date(2026, 11, 22).getTime() };
  const t = awayCardText(trip, now);
  assert.equal(t.on, false);
  assert.equal(t.title, `✈️ Going away ${awayLabel({ from: trip.from, until: trip.from + 1 })}`);
  assert.match(t.title, /20 Dec/);
});
