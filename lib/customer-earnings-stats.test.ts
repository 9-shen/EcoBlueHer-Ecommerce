import test from 'node:test';
import assert from 'node:assert/strict';
import { getCustomerEarningsStats } from './customer-earnings-stats';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_MLM_LEVELS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
} from './seed';
import type { Order, User } from './types';

const SEED_COMMISSIONS = buildSeedCommissions();

test('getCustomerEarningsStats computes accurate Cashback, Referral, and Affiliate stats for Nadia', () => {
  const nadia = SEED_USERS.find((u) => u.id === 'u-nadia');
  assert.ok(nadia, 'Nadia seed user must exist');

  const ordersWithCashback: Order[] = [
    ...SEED_ORDERS,
    {
      ...SEED_ORDERS[0],
      id: 'ord-nadia-cb-1',
      number: 'DA-2026-9901',
      userId: nadia.id,
      customerName: nadia.name,
      customerEmail: nadia.email,
      status: 'delivered',
      cashbackAmount: 45,
      cashbackStatus: 'credited',
      customerOrderSequence: 2,
    },
    {
      ...SEED_ORDERS[0],
      id: 'ord-nadia-cb-2',
      number: 'DA-2026-9902',
      userId: nadia.id,
      customerName: nadia.name,
      customerEmail: nadia.email,
      status: 'awaiting_wire',
      cashbackAmount: 20,
      cashbackStatus: 'pending',
      customerOrderSequence: 3,
    },
  ];

  const stats = getCustomerEarningsStats({
    user: nadia,
    users: SEED_USERS,
    orders: ordersWithCashback,
    commissions: SEED_COMMISSIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });

  // Cashback checks
  assert.equal(stats.cashback.creditedTotal, 45);
  assert.equal(stats.cashback.pendingTotal, 20);
  assert.equal(stats.cashback.rewardedOrderCount, 2);
  assert.equal(stats.cashback.isUnlocked, true);

  // Referral checks (Nadia has Salma & Omar direct, plus downline members & MLM commissions)
  assert.ok(stats.referral.totalEarned > 0, 'Nadia should have positive Referral earnings');
  assert.equal(
    stats.referral.totalEarned,
    Number((stats.referral.approvedEarnings + stats.referral.pendingHold).toFixed(2))
  );
  assert.equal(stats.referral.directMembers, 2);
  assert.ok(stats.referral.totalDownlineMembers >= 5);
  assert.equal(stats.referral.activeTiersCount, 3);
  assert.ok(stats.referral.commissionCount > 0);

  // Affiliate checks (Nadia has tracking links, clicks, conversions, and affiliate commissions)
  assert.ok(stats.affiliate.totalEarned > 0, 'Nadia should have positive Affiliate earnings');
  assert.equal(
    stats.affiliate.totalEarned,
    Number((stats.affiliate.approvedEarnings + stats.affiliate.pendingHold).toFixed(2))
  );
  assert.ok(stats.affiliate.linkCount > 0);
  assert.ok(stats.affiliate.totalClicks > 0);
  assert.ok(stats.affiliate.totalConversions > 0);
  assert.ok(stats.affiliate.conversionRate > 0);
  assert.equal(stats.affiliate.status, 'approved');
});

test('getCustomerEarningsStats returns clean zeros and avoids NaN for a brand-new customer', () => {
  const freshUser: User = {
    id: 'u-fresh',
    name: 'New Buyer',
    email: 'new@example.com',
    phone: '+212600000000',
    password: 'password123',
    role: 'customer',
    status: 'active',
    referralCode: 'REF-NEW',
    sponsorId: 'u-admin',
    affiliateStatus: 'none',
    walletBalance: 0,
    addresses: [],
    createdAt: '2026-12-06T00:00:00Z',
  };

  const stats = getCustomerEarningsStats({
    user: freshUser,
    users: [...SEED_USERS, freshUser],
    orders: SEED_ORDERS,
    commissions: SEED_COMMISSIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });

  assert.equal(stats.cashback.creditedTotal, 0);
  assert.equal(stats.cashback.pendingTotal, 0);
  assert.equal(stats.cashback.isUnlocked, false);
  assert.equal(stats.cashback.nextOrderNumber, 1);

  assert.equal(stats.referral.totalEarned, 0);
  assert.equal(stats.referral.directMembers, 0);
  assert.equal(stats.referral.totalDownlineMembers, 0);
  assert.equal(stats.referral.commissionCount, 0);

  assert.equal(stats.affiliate.totalEarned, 0);
  assert.equal(stats.affiliate.totalClicks, 0);
  assert.equal(stats.affiliate.totalConversions, 0);
  assert.equal(stats.affiliate.conversionRate, 0);
  assert.equal(Number.isNaN(stats.affiliate.conversionRate), false);
  assert.equal(stats.affiliate.effectiveRatePercent, SEED_SETTINGS.affiliateDefaultRate);
});

test('getCustomerEarningsStats respects per-user affiliate commission override and excludes reversed commissions', () => {
  const baseUser = SEED_USERS.find((u) => u.id === 'u-salma')!;
  const customUser: User = { ...baseUser, affiliateCommissionOverride: 15 };

  const customComms = [
    ...SEED_COMMISSIONS,
    {
      id: 'comm-rev-test',
      orderId: 'ord-rev',
      orderNumber: 'DA-REV-1',
      beneficiaryId: customUser.id,
      beneficiaryName: customUser.name,
      source: 'affiliate' as const,
      level: null,
      type: 'percentage' as const,
      rateOrAmount: 15,
      baseAmount: 1000,
      amount: 150,
      status: 'reversed' as const,
      policyApplied: 'stack' as const,
      createdAt: '2026-12-05T00:00:00Z',
    },
  ];

  const baseStats = getCustomerEarningsStats({
    user: customUser,
    users: SEED_USERS,
    orders: SEED_ORDERS,
    commissions: SEED_COMMISSIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });

  const withReversedStats = getCustomerEarningsStats({
    user: customUser,
    users: SEED_USERS,
    orders: SEED_ORDERS,
    commissions: customComms,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });

  assert.equal(withReversedStats.affiliate.effectiveRatePercent, 15);
  assert.equal(withReversedStats.affiliate.totalEarned, baseStats.affiliate.totalEarned);
  assert.equal(withReversedStats.affiliate.commissionCount, baseStats.affiliate.commissionCount);
});
