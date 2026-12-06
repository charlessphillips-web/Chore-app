import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPermissionError, PermissionError } from './permissionError.ts';

test('isPermissionError is true for PermissionError', () => {
  assert.equal(isPermissionError(new PermissionError('x')), true);
  assert.equal(new PermissionError('x').needsSettings, true);
});

test('isPermissionError is false for other errors and non-errors', () => {
  assert.equal(isPermissionError(new Error('x')), false);
  assert.equal(isPermissionError(null), false);
  assert.equal(isPermissionError('x'), false);
});
