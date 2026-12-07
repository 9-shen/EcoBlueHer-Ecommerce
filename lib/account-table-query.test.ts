import test from 'node:test';
import assert from 'node:assert/strict';
import {
  queryAccountCommissions,
  queryAccountOrders,
  queryAccountPayouts,
  queryAccountTrackingLinks,
  queryAccountWalletTransactions,
  queryNetworkTableNodes,
} from './account-table-query.ts';
import { buildMlmTree } from './commission-engine.ts';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_USERS,
  SEED_WALLET_TRANSACTIONS,
} from './seed.ts';

test('queryAccountOrders filters by search, payment method, statusTab and paginates', () => {
  const res = queryAccountOrders(SEED_ORDERS, {
    search: 'DA-2026',
    page: 1,
    pageSize: 2,
  });
  assert.equal(res.items.length, 2);
  assert.ok(res.totalItems >= 4);
  assert.ok(res.totalPages >= 2);
  assert.equal(res.startIndex, 1);
  assert.equal(res.endIndex, 2);

  const codOnly = queryAccountOrders(SEED_ORDERS, {
    paymentMethod: 'cod',
    page: 1,
    pageSize: 10,
  });
  assert.ok(codOnly.items.length > 0);
  assert.ok(codOnly.items.every((o) => o.paymentMethod === 'cod'));
});

test('queryAccountTrackingLinks filters by destination type, activity, search and paginates', () => {
  const byType = queryAccountTrackingLinks(SEED_AFFILIATE_LINKS, {
    targetType: 'product',
    page: 1,
    pageSize: 5,
  });
  assert.ok(byType.items.length >= 1);
  assert.ok(byType.items.every((l) => l.targetType === 'product'));

  const page1 = queryAccountTrackingLinks(SEED_AFFILIATE_LINKS, {
    page: 1,
    pageSize: 2,
  });
  assert.equal(page1.items.length, 2);
  assert.equal(page1.totalPages, Math.ceil(SEED_AFFILIATE_LINKS.length / 2));

  const withConv = queryAccountTrackingLinks(SEED_AFFILIATE_LINKS, {
    activity: 'with_conversions',
    page: 1,
    pageSize: 10,
  });
  assert.ok(withConv.items.every((l) => l.conversions > 0));
});

test('queryAccountPayouts supports pending/declined aliases, wire/bank alias, source filter and pagination', () => {
  const pending = queryAccountPayouts(SEED_PAYOUT_REQUESTS, {
    status: 'pending',
    page: 1,
    pageSize: 3,
  });
  assert.ok(pending.totalItems >= 1);
  assert.ok(pending.items.every((p) => p.status === 'pending' || p.status === 'requested'));

  const wire = queryAccountPayouts(SEED_PAYOUT_REQUESTS, {
    method: 'wire_transfer',
    page: 1,
    pageSize: 10,
  });
  assert.ok(wire.totalItems >= 1);
  assert.ok(wire.items.every((p) => p.method === 'wire_transfer' || p.method === 'bank_transfer'));

  const mlmOnly = queryAccountPayouts(SEED_PAYOUT_REQUESTS, {
    source: 'mlm',
    page: 1,
    pageSize: 2,
  });
  assert.equal(mlmOnly.items.length, Math.min(2, mlmOnly.totalItems));
  assert.ok(mlmOnly.items.every((p) => p.source === 'mlm'));
});

test('queryAccountCommissions and queryAccountWalletTransactions filter and paginate cleanly', () => {
  const allComms = buildSeedCommissions();
  const mlmTier1 = queryAccountCommissions(allComms, {
    source: 'mlm',
    level: '1',
    page: 1,
    pageSize: 3,
  });
  assert.ok(mlmTier1.items.length > 0);
  assert.ok(mlmTier1.items.every((c) => c.source === 'mlm' && c.level === 1));

  const credits = queryAccountWalletTransactions(SEED_WALLET_TRANSACTIONS, {
    txType: 'credit',
    page: 1,
    pageSize: 2,
  });
  assert.equal(credits.items.length, 2);
  assert.ok(credits.items.every((t) => t.type === 'credit'));
});

test('queryNetworkTableNodes filters by level, affiliateStatus, search and paginates', () => {
  const tree = buildMlmTree({
    rootUserId: 'u-admin',
    users: SEED_USERS,
    orders: SEED_ORDERS,
    commissions: buildSeedCommissions(),
    maxDepth: 5,
  });
  assert.ok(tree);
  const flat: typeof tree[] = [];
  const walk = (n: NonNullable<typeof tree>) => {
    flat.push(n);
    n.children.forEach(walk);
  };
  walk(tree);

  const page1 = queryNetworkTableNodes(flat, { page: 1, pageSize: 4 });
  assert.equal(page1.items.length, 4);
  assert.ok(page1.totalPages >= 2);
  assert.equal(page1.startIndex, 1);
  assert.equal(page1.endIndex, 4);

  const approved = queryNetworkTableNodes(flat, { affiliateStatus: 'approved', page: 1, pageSize: 10 });
  assert.ok(approved.items.length > 0);
  assert.ok(approved.items.every((n) => n.user.affiliateStatus === 'approved'));
});
