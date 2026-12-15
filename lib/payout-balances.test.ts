import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyProgramBalanceDelta,
  calculateCustomerPayoutBalances,
  deductCombinedWalletForOrder,
  getProgramMinPayout,
  hydrateUserProgramBalances,
  refundCombinedWalletForOrder,
  validateProgramPayoutRequest,
} from './payout-balances';
import {
  buildSeedCommissions,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
} from './seed';
import type { CommissionRecord, Order, PayoutRequest, User } from './types';

const SEED_COMMISSIONS = buildSeedCommissions();

test('calculateCustomerPayoutBalances keeps Affiliate, Referral, and Cashback independent while combining all for Shop with Wallet', () => {
  const nadia = SEED_USERS.find((u) => u.id === 'u-nadia')!;
  const balances = calculateCustomerPayoutBalances({
    user: nadia,
    orders: SEED_ORDERS,
    commissions: SEED_COMMISSIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    settings: SEED_SETTINGS,
  });

  assert.equal(balances.affiliate.availableToWithdraw, 460);
  assert.equal(balances.mlm.availableToWithdraw, 284.5);
  assert.equal(balances.cashback.availableToWithdraw, 120);
  assert.equal(balances.storeCredit, 0);
  assert.equal(balances.totalWithdrawableAcrossPrograms, 864.5);
  assert.equal(balances.combinedShopWallet, 864.5);

  assert.equal(balances.affiliate.minPayout, 200);
  assert.equal(balances.mlm.minPayout, 200);
  assert.equal(balances.cashback.minPayout, 50);
  assert.equal(balances.affiliate.canWithdraw, true);
  assert.equal(balances.mlm.canWithdraw, true);
  assert.equal(balances.cashback.canWithdraw, true);
});

test('validateProgramPayoutRequest strictly blocks cross-program withdrawal even when combined wallet is larger', () => {
  const nadia = SEED_USERS.find((u) => u.id === 'u-nadia')!;
  const balances = calculateCustomerPayoutBalances({
    user: nadia,
    orders: SEED_ORDERS,
    commissions: SEED_COMMISSIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    settings: SEED_SETTINGS,
  });

  // Combined wallet is 864.50 MAD, but Affiliate is only 460.00 MAD -> 500 MAD Affiliate request must fail
  const overAffiliate = validateProgramPayoutRequest({
    source: 'affiliate',
    amount: 500,
    accountDetails: 'nadia.payouts@daratlas.ma',
    balances,
  });
  assert.equal(overAffiliate.ok, false);
  if (!overAffiliate.ok) {
    assert.match(overAffiliate.error, /Affiliate balance/i);
    assert.match(overAffiliate.error, /460\.00 MAD/);
  }

  // Cashback is 120.00 MAD -> 150 MAD Cashback request must fail
  const overCashback = validateProgramPayoutRequest({
    source: 'cashback',
    amount: 150,
    accountDetails: 'nadia.payouts@daratlas.ma',
    balances,
  });
  assert.equal(overCashback.ok, false);
  if (!overCashback.ok) {
    assert.match(overCashback.error, /Cashback balance/i);
    assert.match(overCashback.error, /120\.00 MAD/);
  }

  // Valid Cashback request of 75 MAD passes (min 50 MAD, available 120 MAD)
  const validCashback = validateProgramPayoutRequest({
    source: 'cashback',
    amount: 75,
    accountDetails: 'nadia.payouts@daratlas.ma',
    balances,
  });
  assert.equal(validCashback.ok, true);

  // Below threshold for Referral (min 200 MAD)
  const belowReferralMin = validateProgramPayoutRequest({
    source: 'mlm',
    amount: 100,
    accountDetails: 'nadia.payouts@daratlas.ma',
    balances,
  });
  assert.equal(belowReferralMin.ok, false);
  if (!belowReferralMin.ok) {
    assert.match(belowReferralMin.error, /Minimum Referral payout/i);
  }
});

test('applyProgramBalanceDelta updates ONLY the targeted program bucket and combined wallet', () => {
  const nadia = SEED_USERS.find((u) => u.id === 'u-nadia')!;
  const afterAffPayout = applyProgramBalanceDelta(nadia, 'affiliate', -250);

  assert.equal(afterAffPayout.programBalances.affiliate, 210);
  assert.equal(afterAffPayout.programBalances.mlm, 284.5);
  assert.equal(afterAffPayout.programBalances.cashback, 120);
  assert.equal(afterAffPayout.walletBalance, 614.5);

  const afterCbCredit = applyProgramBalanceDelta(
    { ...nadia, ...afterAffPayout },
    'cashback',
    35.5
  );
  assert.equal(afterCbCredit.programBalances.affiliate, 210);
  assert.equal(afterCbCredit.programBalances.mlm, 284.5);
  assert.equal(afterCbCredit.programBalances.cashback, 155.5);
  assert.equal(afterCbCredit.walletBalance, 650);
});

test('Shop with Wallet pools all earnings combined across Cashback, Referral, and Affiliate and refunds cleanly', () => {
  const user: Pick<User, 'walletBalance' | 'programBalances'> = {
    walletBalance: 864.5,
    programBalances: { affiliate: 460, mlm: 284.5, cashback: 120 },
  };

  // Spend 500 MAD in shop: takes 120 Cashback + 284.50 Referral + 95.50 Affiliate = 500 MAD
  const spend = deductCombinedWalletForOrder({ user, amountToSpend: 500 });
  assert.equal(spend.nextWalletBalance, 364.5);
  assert.deepEqual(spend.breakdown, {
    storeCredit: 0,
    cashback: 120,
    mlm: 284.5,
    affiliate: 95.5,
  });
  assert.deepEqual(spend.nextProgramBalances, {
    cashback: 0,
    mlm: 0,
    affiliate: 364.5,
  });

  // Refunding the cancelled order restores every exact bucket
  const refunded = refundCombinedWalletForOrder({
    user: {
      walletBalance: spend.nextWalletBalance,
      programBalances: spend.nextProgramBalances,
    },
    refundAmount: 500,
    breakdown: spend.breakdown,
  });
  assert.equal(refunded.nextWalletBalance, 864.5);
  assert.deepEqual(refunded.nextProgramBalances, {
    cashback: 120,
    mlm: 284.5,
    affiliate: 460,
  });
});

test('calculateCustomerPayoutBalances derives ledger balances accurately for users without programBalances', () => {
  const user = {
    id: 'u-synth',
    email: 'synth@daratlas.ma',
    walletBalance: 550,
  };
  const commissions: CommissionRecord[] = [
    {
      id: 'c1',
      orderId: 'o1',
      orderNumber: 'DA-1',
      beneficiaryId: 'u-synth',
      beneficiaryName: 'Synth',
      source: 'affiliate',
      level: null,
      type: 'percentage',
      rateOrAmount: 10,
      baseAmount: 4000,
      amount: 400,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'c2',
      orderId: 'o2',
      orderNumber: 'DA-2',
      beneficiaryId: 'u-synth',
      beneficiaryName: 'Synth',
      source: 'mlm',
      level: 1,
      type: 'percentage',
      rateOrAmount: 5,
      baseAmount: 4000,
      amount: 200,
      status: 'approved',
      policyApplied: 'stack',
      createdAt: '2026-12-02T00:00:00Z',
    },
  ];
  const orders: Order[] = [
    {
      ...SEED_ORDERS[0],
      id: 'o3',
      userId: 'u-synth',
      customerEmail: 'synth@daratlas.ma',
      cashbackAmount: 100,
      cashbackStatus: 'credited',
    },
  ];
  const payoutRequests: PayoutRequest[] = [
    {
      id: 'p1',
      userId: 'u-synth',
      userName: 'Synth',
      source: 'affiliate',
      amount: 150,
      method: 'paypal',
      accountDetails: 'synth@daratlas.ma',
      status: 'pending',
      createdAt: '2026-12-03T00:00:00Z',
    },
  ];

  // Approved/credited minus payouts: affiliate=250, mlm=200, cashback=100 -> sum=550 === walletBalance
  const res = calculateCustomerPayoutBalances({
    user,
    orders,
    commissions,
    payoutRequests,
    settings: { affiliateMinPayout: 200 },
  });

  assert.equal(res.affiliate.availableToWithdraw, 250);
  assert.equal(res.mlm.availableToWithdraw, 200);
  assert.equal(res.cashback.availableToWithdraw, 100);
  assert.equal(res.combinedShopWallet, 550);
});

test('hydrateUserProgramBalances scales seed ratios cleanly for legacy localStorage users', () => {
  const seedNadia = SEED_USERS.find((u) => u.id === 'u-nadia')!;
  const legacyNadia: User = {
    ...seedNadia,
    walletBalance: 432.25, // exactly half of 864.5
    programBalances: undefined,
  };

  const hydrated = hydrateUserProgramBalances(legacyNadia, seedNadia);
  assert.equal(hydrated.affiliate, 230);
  assert.equal(hydrated.mlm, 142.25);
  assert.equal(hydrated.cashback, 60);
  assert.equal(hydrated.affiliate + hydrated.mlm + hydrated.cashback, 432.25);
  assert.equal(getProgramMinPayout('cashback', { affiliateMinPayout: 30 }), 30);
});
