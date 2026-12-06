import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authError } from './authError.ts';

test('our own friendly errors (no code) keep their message', () => {
  assert.equal(authError(new Error('Use a password of at least 8 characters.')), 'Use a password of at least 8 characters.');
  assert.equal(authError(new Error('Still connecting. Try again in a second.')), 'Still connecting. Try again in a second.');
});

test('an unknown Firebase code gets the fallback with the code', () => {
  assert.equal(authError(Object.assign(new Error('boom'), { code: 'auth/weird' })), "Couldn't do that. Please try again later. (auth/weird)");
});

test('the action can be named', () => {
  assert.equal(authError({ code: 'auth/weird' }, 'send it'), "Couldn't send it. Please try again later. (auth/weird)");
});

test('known codes still map', () => {
  assert.equal(authError({ code: 'auth/wrong-password' }), 'Email or password is wrong.');
});

test('a non-error with no code gets the plain fallback', () => {
  assert.equal(authError(undefined), "Couldn't do that. Please try again later.");
});
