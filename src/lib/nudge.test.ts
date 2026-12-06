import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nudgeQuiet, nudgeState, NUDGE_EVERY_MS } from './nudge.ts';

const at = (h: number, m = 0) => new Date(2026, 11, 6, h, m);

test('nudges every 30 minutes', () => {
  assert.equal(NUDGE_EVERY_MS, 30 * 60_000);
  assert.deepEqual(nudgeState(null, at(12)), { kind: 'ready' });
  assert.deepEqual(nudgeState(at(12).getTime(), at(12, 18)), { kind: 'wait', mins: 12 });
  assert.deepEqual(nudgeState(at(12).getTime(), at(12, 29, )), { kind: 'wait', mins: 1 });
  assert.deepEqual(nudgeState(at(12).getTime(), at(12, 30)), { kind: 'ready' });
});

test('no nudges 11pm to 8am', () => {
  assert.equal(nudgeQuiet(at(22, 59)), false);
  assert.equal(nudgeQuiet(at(23)), true);
  assert.equal(nudgeQuiet(at(2)), true);
  assert.equal(nudgeQuiet(at(7, 59)), true);
  assert.equal(nudgeQuiet(at(8)), false);
  assert.deepEqual(nudgeState(null, at(2)), { kind: 'quiet' });
});
