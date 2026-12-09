import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authEmail, ourLink, VERIFY_PAGE } from './authEmails.ts';

const fb = 'https://choreboard-58094.firebaseapp.com/__/auth/action?mode=verifyEmail&oobCode=ABC-123_x&apiKey=KEY&lang=en';

test('ourLink sends the code to our own page, without the API key', () => {
  assert.equal(ourLink(fb), `${VERIFY_PAGE}?mode=verifyEmail&oobCode=ABC-123_x`);
  assert.equal(VERIFY_PAGE, 'https://rotawise.org/verify');
});

test('ourLink keeps a password reset a password reset', () => {
  assert.equal(ourLink(fb.replace('verifyEmail', 'resetPassword')), `${VERIFY_PAGE}?mode=resetPassword&oobCode=ABC-123_x`);
});

test('ourLink refuses a link with no code', () => {
  assert.throws(() => ourLink('https://x.firebaseapp.com/__/auth/action?mode=verifyEmail'));
});

test('verify email: subject, button link, a plain-text copy, and the name', () => {
  const e = authEmail('verify', 'https://rotawise.org/verify?mode=verifyEmail&oobCode=A', 'Charlie');
  assert.equal(e.subject, 'Confirm your email for Rotawise');
  assert.match(e.html, /href="https:\/\/rotawise\.org\/verify\?mode=verifyEmail&amp;oobCode=A"/);
  assert.match(e.html, /Hi Charlie,/);
  assert.match(e.html, /Confirm my email/);
  assert.match(e.text, /https:\/\/rotawise\.org\/verify\?mode=verifyEmail&oobCode=A/);
});

test('reset email has its own words', () => {
  const e = authEmail('reset', 'https://rotawise.org/verify?mode=resetPassword&oobCode=A');
  assert.equal(e.subject, 'Reset your Rotawise password');
  assert.match(e.html, /Hi there,/);
  assert.match(e.html, /Choose a new password/);
  assert.match(e.text, /didn’t ask/);
});

test('names are made safe for HTML', () => {
  const e = authEmail('verify', 'https://rotawise.org/verify?mode=verifyEmail&oobCode=A', '<b>Sam</b>');
  assert.doesNotMatch(e.html, /<b>Sam<\/b>/);
  assert.match(e.html, /&lt;b&gt;Sam&lt;\/b&gt;/);
});
