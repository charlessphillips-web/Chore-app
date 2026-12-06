import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEmailAction } from './emailAction.ts';

test('reads the mode and code from a Firebase email link', () => {
  assert.deepEqual(parseEmailAction('?mode=verifyEmail&oobCode=abc&apiKey=x'), { mode: 'verifyEmail', code: 'abc' });
  assert.deepEqual(parseEmailAction('mode=resetPassword&oobCode=z'), { mode: 'resetPassword', code: 'z' });
  assert.equal(parseEmailAction('?mode=recoverEmail&oobCode=q').mode, 'recoverEmail');
});

test('an unknown mode is null', () => {
  assert.equal(parseEmailAction('?mode=hack&oobCode=abc').mode, null);
  assert.equal(parseEmailAction('').mode, null);
});

test('a missing or empty code is null', () => {
  assert.equal(parseEmailAction('?mode=verifyEmail').code, null);
  assert.equal(parseEmailAction('?mode=verifyEmail&oobCode=').code, null);
});
