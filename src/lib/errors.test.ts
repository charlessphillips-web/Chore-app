import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallbackError } from './errors.ts';

test('fallback names the action and includes the code in brackets', () => {
  assert.equal(
    fallbackError('connect Apple', 'auth/internal-error'),
    "Couldn't connect Apple. Please try again later. (auth/internal-error)",
  );
});

test('fallback without a code has no brackets', () => {
  assert.equal(fallbackError('sign in', ''), "Couldn't sign in. Please try again later.");
});
