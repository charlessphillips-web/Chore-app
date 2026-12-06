import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOwnerWebPath, isWebPathAllowed, normalizePath } from './webGate.ts';

test('public and owner pages are allowed on the website', () => {
  for (const p of ['/privacy', '/terms', '/verify', '/verify?mode=verifyEmail&oobCode=a', '/owner', '/settings/dashboard', '/settings/inbox', '/privacy/', '/owner?x=1', '/terms#top']) {
    assert.equal(isWebPathAllowed(p), true, p);
  }
});

test('the old app pages are not allowed on the website', () => {
  for (const p of ['/', '/home', '/sign-in', '/welcome', '/settings', '/settings/account', '/chore/bins', '/privacyx']) {
    assert.equal(isWebPathAllowed(p), false, p);
  }
});

test('only the dashboard, inbox and owner page need an owner', () => {
  assert.equal(isOwnerWebPath('/settings/inbox'), true);
  assert.equal(isOwnerWebPath('/settings/dashboard/'), true);
  assert.equal(isOwnerWebPath('/privacy'), false);
});

test('normalizePath drops queries, hashes and a trailing slash', () => {
  assert.equal(normalizePath('/owner/?a=1#b'), '/owner');
  assert.equal(normalizePath('/'), '/');
});
