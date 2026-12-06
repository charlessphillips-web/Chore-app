import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupByRoom } from './choreGroups.ts';

const c = (key: string, name: string, group?: string) => ({ key, name, group });

test('groupByRoom: rooms in order, A-Z inside, no empty rooms', () => {
  const out = groupByRoom([
    c('garden', 'Garden'),
    c('x', 'Zebra thing'),
    c('hoover', 'Hoovering'),
    c('sink', 'wiping sink'),
    c('dish', 'Dishes'),
    c('b-toilet', 'Toilet', 'Bathroom 1'),
  ]);
  assert.deepEqual(out.map((g) => g.room), ['Kitchen', 'Living room', 'Bathrooms', 'Outside', 'Other']);
  assert.deepEqual(out[0].list.map((x) => x.name), ['Dishes', 'wiping sink']);
  const none = groupByRoom([c('dish', 'Dishes')]);
  assert.deepEqual(none.map((g) => g.room), ['Kitchen']);
  assert.deepEqual(groupByRoom([]), []);
});
