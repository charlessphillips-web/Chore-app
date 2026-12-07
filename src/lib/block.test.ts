import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hideForMe, MAX_BLOCKED, mutedBy, reportMessage, toggleBlocked } from './block.ts';

const log = (id: string, userId: string, reactions: Record<string, string> = {}): { id: string; userId: string; photoThumb: string | null; beforePhoto: string | null; note: string | null; reactions: Record<string, string>; hidden?: boolean } =>
  ({ id, userId, photoThumb: 'img', beforePhoto: 'before', note: 'did the oven', reactions });

test('a housemate who blocked you gets no notifications from you', () => {
  assert.equal(mutedBy({ blocked: ['sam'] }, 'sam'), true);
  assert.equal(mutedBy({ blocked: ['sam'] }, 'alex'), false);
  assert.equal(mutedBy({}, 'sam'), false);
  assert.equal(mutedBy({ blocked: ['sam'] }, null), false);
});

test('blocking and unblocking keeps the list tidy', () => {
  assert.deepEqual(toggleBlocked([], 'sam', true), ['sam']);
  assert.deepEqual(toggleBlocked(['sam'], 'sam', true), ['sam']);
  assert.deepEqual(toggleBlocked(['sam', 'alex'], 'sam', false), ['alex']);
  assert.equal(toggleBlocked(Array.from({ length: MAX_BLOCKED }, (_, i) => `u${i}`), 'new', true).length, MAX_BLOCKED);
});

test("blocked people's photos, notes and reactions are hidden; others untouched", () => {
  const logs = [log('1', 'sam'), log('2', 'alex', { sam: '😂', jo: '👏' }), log('3', 'jo')];
  const out = hideForMe(logs, ['sam'], []);
  assert.deepEqual(out[0], { ...logs[0], photoThumb: null, beforePhoto: null, note: null, hidden: true });
  assert.deepEqual(out[1].reactions, { jo: '👏' });
  assert.equal(out[1].photoThumb, 'img');
  assert.equal(out[1].hidden, undefined);
  assert.equal(out[2], logs[2]);
});

test('a photo you reported is hidden for you', () => {
  const out = hideForMe([log('1', 'alex'), log('2', 'alex')], [], ['2']);
  assert.equal(out[0].photoThumb, 'img');
  assert.equal(out[1].photoThumb, null);
  assert.equal(out[1].hidden, true);
});

test('nothing blocked = same list back', () => {
  const logs = [log('1', 'sam')];
  assert.equal(hideForMe(logs, [], []), logs);
});

test('report text', () => {
  assert.equal(reportMessage('Sam', 'Spam or fake', '  ', 'person'), 'Report about Sam (the person): Spam or fake.');
  assert.equal(reportMessage('Sam', 'Rude or sexual photo', 'not ok', 'photo'), 'Report about Sam (a photo): Rude or sexual photo. not ok');
});
