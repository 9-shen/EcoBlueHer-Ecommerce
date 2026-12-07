import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAffiliateProgramStats,
  queryAffiliatePartners,
  queryAffiliateTrackingLinks,
} from './affiliate-stats.ts';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
} from './seed.ts';

test('calculateAffiliateProgramStats aggregates partners, clicks, CVR, revenue, commissions, and payouts', () => {
  const stats = calculateAffiliateProgramStats({
    users: SEED_USERS,
    affiliateLinks: SEED_AFFILIATE_LINKS,
    commissions: buildSeedCommissions(),
    payoutRequests: SEED_PAYOUT_REQUESTS,
    orders: SEED_ORDERS,
  });

  assert.equal(stats.totalPartners, 6);
  assert.equal(stats.approvedPartners, 5);
  assert.equal(stats.pendingPartners, 1);
  assert.equal(stats.suspendedPartners, 0);
  assert.equal(stats.totalLinks, SEED_AFFILIATE_LINKS.length);
  assert.ok(stats.totalClicks > 1000);
  assert.ok(stats.totalConversions > 30);
  assert.ok(stats.conversionRate > 0 && stats.conversionRate < 100);
  assert.ok(stats.trackedRevenue > 40000);
  assert.ok(stats.affiliatePayoutsPaid > 0);
  assert.ok(stats.topPartner);
  assert.equal(stats.topPartner?.userId, 'u-nadia');
});

test('queryAffiliatePartners filters by status/search and paginates accurately', () => {
  const commissions = buildSeedCommissions();

  const p1 = queryAffiliatePartners(SEED_USERS, SEED_AFFILIATE_LINKS, commissions, SEED_SETTINGS, {
    page: 1,
    pageSize: 5,
  });
  assert.equal(p1.totalItems, 6);
  assert.equal(p1.totalPages, 2);
  assert.equal(p1.items.length, 5);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 5);

  const p2 = queryAffiliatePartners(SEED_USERS, SEED_AFFILIATE_LINKS, commissions, SEED_SETTINGS, {
    page: 2,
    pageSize: 5,
  });
  assert.equal(p2.items.length, 1);
  assert.equal(p2.items[0].user.id, 'u-leila');

  const pendingOnly = queryAffiliatePartners(
    SEED_USERS,
    SEED_AFFILIATE_LINKS,
    commissions,
    SEED_SETTINGS,
    { status: 'pending', page: 1, pageSize: 5 }
  );
  assert.equal(pendingOnly.totalItems, 1);
  assert.equal(pendingOnly.items[0].user.id, 'u-omar');

  const nadia = queryAffiliatePartners(
    SEED_USERS,
    SEED_AFFILIATE_LINKS,
    commissions,
    SEED_SETTINGS,
    { search: 'AFF-NADIA', page: 1, pageSize: 5 }
  );
  assert.equal(nadia.totalItems, 1);
  assert.equal(nadia.items[0].effectiveRate, 10);
  assert.ok(nadia.items[0].clicks > 800);
});

test('queryAffiliateTrackingLinks filters by targetType/search and paginates cleanly', () => {
  const p1 = queryAffiliateTrackingLinks(SEED_AFFILIATE_LINKS, SEED_USERS, {
    page: 1,
    pageSize: 5,
  });
  assert.equal(p1.totalItems, SEED_AFFILIATE_LINKS.length);
  assert.equal(p1.items.length, Math.min(5, SEED_AFFILIATE_LINKS.length));

  const productLinks = queryAffiliateTrackingLinks(SEED_AFFILIATE_LINKS, SEED_USERS, {
    targetType: 'product',
    page: 1,
    pageSize: 5,
  });
  assert.ok(productLinks.totalItems >= 1);
  assert.equal(productLinks.items.every((r) => r.link.targetType === 'product'), true);

  const byPartner = queryAffiliateTrackingLinks(SEED_AFFILIATE_LINKS, SEED_USERS, {
    search: 'Youssef',
    page: 1,
    pageSize: 5,
  });
  assert.ok(byPartner.totalItems >= 1);
  assert.equal(byPartner.items.every((r) => r.partnerName.includes('Youssef')), true);
});
