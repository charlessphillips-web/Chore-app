import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileErrors } from './profileCheck.ts';

const empty = { username: '', dob: '', gender: null, isStudent: null, university: '' };

test('all empty: every question gets its own error', () => {
  const e = profileErrors(empty);
  for (const k of ['username', 'dob', 'gender', 'student'] as const) assert.ok(e[k], k);
  assert.equal(e.gender, 'Please choose a gender option.');
  assert.equal(e.university, undefined);
});

test('student with an unknown university gets a university error', () => {
  const e = profileErrors({ username: 'Sam', dob: '2004-03-07', gender: 'Male', isStudent: true, university: 'Hogwarts' });
  assert.ok(e.university);
  assert.deepEqual(Object.keys(e), ['university']);
});

test('complete valid input has no errors', () => {
  assert.deepEqual(profileErrors({ username: 'Sam', dob: '2004-03-07', gender: 'Female', isStudent: true, university: 'University of Exeter' }), {});
  assert.deepEqual(profileErrors({ username: 'Sam', dob: '2004-03-07', gender: 'Other', isStudent: false, university: '' }), {});
});
