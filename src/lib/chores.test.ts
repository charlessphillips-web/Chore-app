import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addBathroom, bathroomGroups, bathroomName, choreIcon, choreSize, removeBathroom, setBathroomUsers, sizeLabel, taskName } from './chores.ts';

test('toilet-only rooms: toilet and sink, no shower', () => {
  const list = addBathroom([], 'Ground floor toilet', []);
  assert.ok(Array.isArray(list));
  if (!Array.isArray(list)) return;
  assert.deepEqual(list.map((c) => c.name), ['Ground floor toilet: Toilet', 'Ground floor toilet: Sink & mirror', 'Ground floor toilet: Whole loo']);
  assert.equal(choreSize(list[2]), 2);
  assert.equal(bathroomName('Downstairs loo'), 'Downstairs loo');
  const full = addBathroom([], 'Ground floor', []);
  assert.ok(Array.isArray(full) && full.some((c) => c.key.endsWith(' shower')));
});

test('bathrooms: add, names, users, remove', () => {
  const list = addBathroom([], 'Top floor', ['a', 'b']);
  assert.ok(Array.isArray(list));
  assert.equal(list.length, 4);
  assert.equal(list[0].name, 'Top floor bathroom: Toilet');
  assert.equal(list[0].key, 'top floor bathroom toilet');
  assert.equal(choreSize(list[3]), 3);
  assert.deepEqual(list[0].users, ['a', 'b']);
  assert.equal(taskName(list[1]), 'Shower / bath');
  assert.equal(bathroomName("Charlie's en-suite"), "Charlie's en-suite");
  assert.deepEqual(bathroomGroups(list), ['Top floor bathroom']);
  assert.equal(typeof addBathroom(list, 'top floor', []), 'string');
  assert.deepEqual(setBathroomUsers(list, 'Top floor bathroom', ['c'])[2].users, ['c']);
  assert.equal(removeBathroom(list, 'Top floor bathroom').length, 0);
  assert.equal(choreIcon(list[0].key), 'water-outline');
});

test('withBigBins adds or switches on the big bins chore once', async () => {
  const { withBigBins, DEFAULT_CHORES } = await import('./chores.ts');
  const key = 'taking big bins out on bin days';
  const without = DEFAULT_CHORES.filter((c) => c.key !== key);
  const added = withBigBins(without);
  assert.equal(added.filter((c) => c.key === key).length, 1);
  assert.equal(withBigBins(added), added);
  const off = added.map((c) => (c.key === key ? { ...c, active: false } : c));
  assert.equal(withBigBins(off).find((c) => c.key === key)?.active, true);
});

test('size labels: name and points together, as the chips show them', () => {
  assert.equal(sizeLabel(1), 'Quick 1pt');
  assert.equal(sizeLabel(2), 'Medium 2pts');
  assert.equal(sizeLabel(3), 'Big 3pts');
});
