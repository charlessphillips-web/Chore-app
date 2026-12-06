import test from 'node:test';
import assert from 'node:assert/strict';
import { binSummary, canContinue, emptyBinDraft, nextStep, prevStep, type BinDraft } from './binWizard.ts';

test('steps run which -> often -> next -> confirm and stop at the ends', () => {
  assert.equal(nextStep('which'), 'often');
  assert.equal(nextStep('often'), 'next');
  assert.equal(nextStep('next'), 'confirm');
  assert.equal(nextStep('confirm'), 'confirm');
  assert.equal(prevStep('confirm'), 'next');
  assert.equal(prevStep('next'), 'often');
  assert.equal(prevStep('often'), 'which');
  assert.equal(prevStep('which'), 'which');
});

test('nothing is pre-picked: every step is blocked on an empty draft', () => {
  const d = emptyBinDraft();
  assert.equal(canContinue('which', d), false);
  assert.equal(canContinue('often', d), false);
  assert.equal(canContinue('next', d), false);
  assert.equal(canContinue('confirm', d), false);
});

test('canContinue opens once that step is answered', () => {
  const d: BinDraft = { ...emptyBinDraft(), name: 'Recycling' };
  assert.equal(canContinue('which', d), true);
  assert.equal(canContinue('often', d), false);
  const e: BinDraft = { ...d, every: 2 };
  assert.equal(canContinue('often', e), true);
  assert.equal(canContinue('next', e), false);
  const f: BinDraft = { ...e, anchor: '2026-12-09' };
  assert.equal(canContinue('next', f), true);
  assert.equal(canContinue('confirm', f), true);
});

test('"Other" needs a real name before continuing', () => {
  const d: BinDraft = { ...emptyBinDraft(), other: true, name: '' };
  assert.equal(canContinue('which', d), false);
  assert.equal(canContinue('which', { ...d, name: 'C' }), false);
  assert.equal(canContinue('which', { ...d, name: ' Cardboard ' }), true);
});

test('binSummary reads like a sentence', () => {
  const d: BinDraft = { name: 'Recycling', other: false, every: 2, anchor: '2026-12-08' };
  assert.equal(binSummary(d), 'Recycling · every 2 weeks · next Tue 8 Dec');
  assert.equal(binSummary({ ...d, name: ' Cardboard ', other: true, every: 1 }), 'Cardboard · every week · next Tue 8 Dec');
});
