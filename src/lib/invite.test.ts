import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inviteMessage } from './invite.ts';

test('inviteMessage is three lines with the house name and code', () => {
  assert.equal(
    inviteMessage('Elm Road', 'C2H4HC'),
    'Join our house "Elm Road" on Rotawise 🏠\n1. Download Rotawise from the App Store\n2. Enter code: C2H4HC',
  );
});

test('inviteMessage keeps quotes and emoji in the house name unchanged', () => {
  const name = 'Jack\'s "Palace" 🏡';
  assert.ok(inviteMessage(name, 'ABC123').startsWith(`Join our house "${name}" on Rotawise`));
});

test('inviteMessage has no link', () => {
  const msg = inviteMessage('Elm Road', 'C2H4HC');
  assert.ok(!msg.includes('http'));
  assert.ok(!msg.includes('rotawise.org'));
});
