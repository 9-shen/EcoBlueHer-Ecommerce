import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPayoutStatusTransition,
  formatPayoutPreferenceSummary,
  validatePayoutPreference,
} from './payout-preferences';
import { queryCustomerPayouts } from './customer-table-query';
import { SEED_PAYOUT_REQUESTS, SEED_USERS, SEED_WALLET_TRANSACTIONS } from './seed';

test('validatePayoutPreference validates PayPal, Wire Transfer, and Custom payout methods', () => {
  const badPaypal = validatePayoutPreference({ method: 'paypal', paypalEmail: 'not-an-email' });
  assert.equal(badPaypal.ok, false);

  const okPaypal = validatePayoutPreference({
    method: 'paypal',
    paypalEmail: '  Nadia.Payouts@DarAtlas.ma ',
  });
  assert.equal(okPaypal.ok, true);
  if (okPaypal.ok) {
    assert.equal(okPaypal.normalized.paypalEmail, 'nadia.payouts@daratlas.ma');
  }

  const badWire = validatePayoutPreference({
    method: 'wire_transfer',
    bankName: 'CIH Bank',
    accountHolder: '',
    ibanOrRib: '123',
  });
  assert.equal(badWire.ok, false);

  const okWire = validatePayoutPreference({
    method: 'wire_transfer',
    bankName: 'Attijariwafa Bank',
    accountHolder: 'Nadia Benali',
    ibanOrRib: 'MA64 0077 8000 0421 9000 1234 5678',
    swiftCode: 'bcmamama',
  });
  assert.equal(okWire.ok, true);
  if (okWire.ok) {
    assert.equal(okWire.normalized.swiftCode, 'BCMAMAMA');
  }

  const badCustom = validatePayoutPreference({
    method: 'custom',
    customMethodName: 'Wise',
    customDetails: '   ',
  });
  assert.equal(badCustom.ok, false);

  const okCustom = validatePayoutPreference({
    method: 'custom',
    customMethodName: 'Wise Multi-Currency',
    customDetails: 'nadia@daratlas.ma (EUR/MAD)',
  });
  assert.equal(okCustom.ok, true);
  if (okCustom.ok) {
    const summary = formatPayoutPreferenceSummary(okCustom.normalized);
    assert.equal(summary.configured, true);
    assert.equal(summary.prefillMethod, 'custom');
    assert.match(summary.destinationSummary, /Wise Multi-Currency/);
  }
});

test('applyPayoutStatusTransition handles Approve, Decline (refund), Pending (re-open), and Paid', () => {
  const users = SEED_USERS.map((u) => ({ ...u }));
  const payouts = SEED_PAYOUT_REQUESTS.map((p) => ({ ...p }));
  const txs = SEED_WALLET_TRANSACTIONS.map((t) => ({ ...t }));

  const nadiaBefore = users.find((u) => u.id === 'u-nadia')!.walletBalance;
  // pay-4 is Nadia's pending 220 MAD MLM payout
  const pendingReq = payouts.find((p) => p.id === 'pay-4');
  assert.ok(pendingReq);

  // 1. Approve pending payout (wallet unchanged, already reserved on request)
  const approved = applyPayoutStatusTransition({
    payoutId: 'pay-4',
    nextStatus: 'approved',
    users,
    payoutRequests: payouts,
    walletTransactions: txs,
    nowIso: '2026-12-02T10:00:00Z',
  });
  assert.equal(approved.changed, true);
  assert.equal(approved.walletDelta, 0);
  assert.equal(approved.payoutRequests.find((p) => p.id === 'pay-4')?.status, 'approved');

  // 2. Decline approved payout -> refunds 220 MAD back to wallet and adds credit ledger entry
  const declined = applyPayoutStatusTransition({
    payoutId: 'pay-4',
    nextStatus: 'declined',
    users: approved.users,
    payoutRequests: approved.payoutRequests,
    walletTransactions: approved.walletTransactions,
    nowIso: '2026-12-02T10:05:00Z',
  });
  assert.equal(declined.changed, true);
  assert.equal(declined.walletDelta, 220);
  assert.equal(
    declined.users.find((u) => u.id === 'u-nadia')!.walletBalance,
    nadiaBefore + 220
  );
  assert.equal(declined.walletTransactions[0]?.type, 'credit');
  assert.equal(declined.walletTransactions[0]?.amount, 220);

  // 3. Re-open declined payout back to Pending -> re-deducts 220 MAD and clears processedAt
  const reopened = applyPayoutStatusTransition({
    payoutId: 'pay-4',
    nextStatus: 'pending',
    users: declined.users,
    payoutRequests: declined.payoutRequests,
    walletTransactions: declined.walletTransactions,
    nowIso: '2026-12-02T10:10:00Z',
  });
  assert.equal(reopened.changed, true);
  assert.equal(reopened.walletDelta, -220);
  assert.equal(reopened.users.find((u) => u.id === 'u-nadia')!.walletBalance, nadiaBefore);
  assert.equal(reopened.payoutRequests.find((p) => p.id === 'pay-4')?.status, 'pending');
  assert.equal(reopened.payoutRequests.find((p) => p.id === 'pay-4')?.processedAt, undefined);

  // 4. Mark Paid -> sets processedAt
  const paid = applyPayoutStatusTransition({
    payoutId: 'pay-4',
    nextStatus: 'paid',
    users: reopened.users,
    payoutRequests: reopened.payoutRequests,
    walletTransactions: reopened.walletTransactions,
    nowIso: '2026-12-02T10:15:00Z',
  });
  assert.equal(paid.payoutRequests.find((p) => p.id === 'pay-4')?.status, 'paid');
  assert.equal(
    paid.payoutRequests.find((p) => p.id === 'pay-4')?.processedAt,
    '2026-12-02T10:15:00Z'
  );
});

test('queryCustomerPayouts supports pending/requested and declined/rejected aliases with pagination', () => {
  const nadiaPayouts = SEED_PAYOUT_REQUESTS.filter((p) => p.userId === 'u-nadia');
  assert.ok(nadiaPayouts.length >= 6, 'Expected at least 6 demo payouts for Nadia');

  const page1 = queryCustomerPayouts(nadiaPayouts, { page: 1, pageSize: 5 });
  assert.equal(page1.items.length, 5);
  assert.equal(page1.totalPages, 2);

  const pendingOnly = queryCustomerPayouts(nadiaPayouts, { status: 'pending', page: 1, pageSize: 10 });
  assert.ok(pendingOnly.totalItems >= 2);
  assert.ok(
    pendingOnly.items.every((p) => p.status === 'pending' || p.status === 'requested')
  );

  const declinedOnly = queryCustomerPayouts(nadiaPayouts, { status: 'declined', page: 1, pageSize: 10 });
  assert.ok(declinedOnly.totalItems >= 1);
  assert.ok(
    declinedOnly.items.every((p) => p.status === 'declined' || p.status === 'rejected')
  );
});
