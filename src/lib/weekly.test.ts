import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundupLine, weekCounts, weekStart } from './weekly.ts';

test('the week starts on Monday', () => {
  assert.equal(weekStart(new Date(2026, 11, 6, 18)).getTime(), new Date(2026, 10, 30).getTime()); // Sun 6 Dec → Mon 30 Nov
  assert.equal(weekStart(new Date(2026, 11, 7, 9)).getTime(), new Date(2026, 11, 7).getTime()); // Monday itself
});

test('round-up: everyone listed, most first, you called You', () => {
  const since = new Date(2026, 10, 30).getTime();
  const members = [{ uid: 'me', username: 'Charlie' }, { uid: 'f', username: 'Fabio' }, { uid: 'p', username: 'Fillip' }];
  const logs = [
    { userId: 'me', at: since + 1 }, { userId: 'me', at: since + 2 }, { userId: 'me', at: since + 3 },
    { userId: 'f', at: since + 4 }, { userId: 'f', at: since + 5, status: 'rejected' },
    { userId: 'p', at: since - 1 },
  ];
  const c = weekCounts(logs, members, since);
  assert.deepEqual(c.map((x) => x.count), [3, 1, 0]);
  assert.equal(roundupLine(c, 'me'), 'You 3 · Fabio 1 · Fillip 0');
  assert.equal(roundupLine(c, 'f'), 'Charlie 3 · You 1 · Fillip 0');
});
