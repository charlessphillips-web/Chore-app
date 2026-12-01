import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directDebts, openDebts, owedFor, payUpFirst, settleUp, type Debt } from './debts.ts';

const offer = (id: string, from: string, to: string, price: number, over: object = {}) => ({
  id, status: 'done', paid: false, fromUid: from, fromName: from, doerUid: to, doerName: to, price, agreedPrice: null, choreName: 'Sitting room', logId: 'L' + id, ...over,
});
const checked = () => ({ at: 0, checked: true });

test('only done, checked, unpaid deals are debts', () => {
  const offers = [offer('1', 'Fillip', 'Cam', 5000), offer('2', 'Cam', 'Me', 300, { status: 'open' }), offer('3', 'A', 'B', 100, { paid: true })];
  assert.equal(openDebts(offers, checked).length, 1);
  assert.equal(openDebts(offers, () => ({ at: 0, checked: false })).length, 0);
  assert.equal(openDebts([offer('4', 'A', 'B', 100, { agreedPrice: 250 })], checked)[0].amount, 250);
});

test('pay up first', () => {
  const debts = openDebts([offer('1', 'Cam', 'Me', 300)], checked);
  assert.equal(payUpFirst('Cam', debts), "Pay Me £3 first. You can't offer money for chores while you owe some.");
  assert.equal(payUpFirst('Me', debts), null);
});

test('settle up uses the fewest payments', () => {
  const d = (from: string, to: string, amount: number): Debt => ({ offerId: from + to, from, fromName: from, to, toName: to, amount, chore: 'x', since: 0 });
  // Fillip owes Cam £50, Cam owes Me £3 → Fillip pays Cam £47 and Me £3
  const t = settleUp([d('Fillip', 'Cam', 5000), d('Cam', 'Me', 300)]);
  assert.deepEqual(t.map((x) => [x.from, x.to, x.amount]), [['Fillip', 'Cam', 4700], ['Fillip', 'Me', 300]]);
  // Owing each other cancels out
  assert.deepEqual(settleUp([d('A', 'B', 500), d('B', 'A', 500)]), []);
  assert.deepEqual(settleUp([d('A', 'B', 500), d('B', 'A', 200)]).map((x) => [x.from, x.to, x.amount]), [['A', 'B', 300]]);
  assert.equal(directDebts([d('A', 'B', 1), d('B', 'A', 1)], 'A', 'B').length, 1);
});

test('how long', () => {
  assert.equal(owedFor(0, 6 * 86_400_000 + 5), '6 days');
  assert.equal(owedFor(0, 1000), 'today');
});
