import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canJoin, PARTY_JOBS, partyChoreKey, partyProgress, sortJobs, type Party, type PartyJob } from './party.ts';

const job = (id: string, size: 1 | 2 | 3, by: string | null = null, logId: string | null = null): PartyJob => ({ id, name: id, size, by, byName: by, logId });
const party = (over: Partial<Party> = {}): Party => ({
  id: 'p', name: 'Party', createdBy: 'a', createdByName: 'A', createdAt: 0, hosts: ['a', 'b'], hostsOnly: false, open: true,
  jobs: [job('cans', 1, 'a', 'L1'), job('hoover', 2, 'b'), job('floors', 3), job('glasses', 2, 'c')], ...over,
});

test('ready-made jobs have unique ids and sizes 1-3', () => {
  assert.equal(new Set(PARTY_JOBS.map((j) => j.id)).size, PARTY_JOBS.length);
  assert.ok(PARTY_JOBS.every((j) => [1, 2, 3].includes(j.size)));
  assert.equal(partyChoreKey('hoover'), 'party hoover');
});

test('hosts only', () => {
  assert.equal(canJoin(party(), 'c'), true);
  assert.equal(canJoin(party({ hostsOnly: true }), 'c'), false);
  assert.equal(canJoin(party({ hostsOnly: true }), 'b'), true);
  assert.equal(canJoin(party({ open: false }), 'a'), false);
});

test('progress and order', () => {
  assert.deepEqual(partyProgress(party()), { done: 1, claimed: 2, total: 4, points: 8, pointsDone: 1 });
  assert.deepEqual(sortJobs(party().jobs, 'b').map((j) => j.id), ['hoover', 'floors', 'glasses', 'cans']);
});
