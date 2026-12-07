import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomerDossier } from './admin-customer.ts';
import {
  executeCustomerTabQuery,
  normalizeCustomerTab,
  paginateSlice,
  queryAdminCustomers,
  queryCustomerDownline,
  queryCustomerOrders,
  queryCustomerPayouts,
  queryCustomerWallet,
} from './customer-table-query.ts';
import {
  buildSeedCommissions,
  SEED_AFFILIATE_LINKS,
  SEED_MLM_LEVELS,
  SEED_ORDERS,
  SEED_PAYOUT_REQUESTS,
  SEED_SETTINGS,
  SEED_USERS,
  SEED_WALLET_TRANSACTIONS,
} from './seed.ts';

test('paginateSlice clamps out-of-range pages and computes start/end indices accurately', () => {
  const rows = [1, 2, 3, 4, 5, 6, 7];
  const p1 = paginateSlice(rows, 1, 3);
  assert.deepEqual(p1.items, [1, 2, 3]);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 3);

  const p3 = paginateSlice(rows, 99, 3);
  assert.equal(p3.page, 3);
  assert.deepEqual(p3.items, [7]);
  assert.equal(p3.startIndex, 7);
  assert.equal(p3.endIndex, 7);

  const empty = paginateSlice([], 1, 5);
  assert.equal(empty.totalItems, 0);
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);
});

test('normalizeCustomerTab falls back safely to overview for unknown values', () => {
  assert.equal(normalizeCustomerTab('orders'), 'orders');
  assert.equal(normalizeCustomerTab('mlm'), 'mlm');
  assert.equal(normalizeCustomerTab('invalid-tab'), 'overview');
  assert.equal(normalizeCustomerTab(undefined), 'overview');
});

test('customer tab filters and pagination work across orders, downline, wallet, and payouts', () => {
  const dossier = buildCustomerDossier({
    userId: 'u-nadia',
    users: SEED_USERS,
    orders: SEED_ORDERS,
    commissions: buildSeedCommissions(),
    affiliateLinks: SEED_AFFILIATE_LINKS,
    walletTransactions: SEED_WALLET_TRANSACTIONS,
    payoutRequests: SEED_PAYOUT_REQUESTS,
    mlmLevels: SEED_MLM_LEVELS,
    settings: SEED_SETTINGS,
  });
  assert.ok(dossier);

  // Orders filter by status
  const shippedOrders = queryCustomerOrders(dossier.orders, { status: 'shipped', pageSize: 5 });
  assert.equal(shippedOrders.items.every((o) => o.status === 'shipped'), true);

  // Downline filter by level + pagination
  const level1 = queryCustomerDownline(dossier.downlineMembers, { level: '1', page: 1, pageSize: 1 });
  assert.equal(level1.totalItems, 2);
  assert.equal(level1.totalPages, 2);
  assert.equal(level1.items.length, 1);
  assert.equal(level1.items[0].level, 1);

  // Wallet filter by transaction type
  const payoutsTx = queryCustomerWallet(dossier.walletTransactions, { txType: 'payout' });
  assert.equal(payoutsTx.items.every((t) => t.type === 'payout'), true);

  // Payouts filter by source
  const mlmPayouts = queryCustomerPayouts(dossier.payoutRequests, { payoutSource: 'mlm' });
  assert.equal(mlmPayouts.items.every((p) => p.source === 'mlm'), true);

  // Combined tab query execution
  const mlmQuery = executeCustomerTabQuery(dossier, 'mlm', {
    mlmSubView: 'commissions',
    status: 'approved',
    page: 1,
    pageSize: 2,
  });
  assert.equal(mlmQuery.mlmSubView, 'commissions');
  assert.equal(mlmQuery.mlmCommissions.items.every((c) => c.status === 'approved'), true);
});

test('queryAdminCustomers paginates, enriches sponsor/order counts, and filters accurately', () => {
  const page1 = queryAdminCustomers(SEED_USERS, SEED_ORDERS, { page: 1, pageSize: 5 });
  assert.equal(page1.totalItems, SEED_USERS.length);
  assert.equal(page1.totalPages, Math.ceil(SEED_USERS.length / 5));
  assert.equal(page1.items.length, 5);
  assert.equal(page1.startIndex, 1);
  assert.equal(page1.endIndex, 5);

  const page2 = queryAdminCustomers(SEED_USERS, SEED_ORDERS, { page: 2, pageSize: 5 });
  assert.equal(page2.page, 2);
  assert.equal(page2.items.length, SEED_USERS.length - 5);
  assert.equal(page2.startIndex, 6);
  assert.equal(page2.endIndex, SEED_USERS.length);

  // Search by referral code
  const nadiaResult = queryAdminCustomers(SEED_USERS, SEED_ORDERS, {
    search: 'AFF-NADIA',
    page: 1,
    pageSize: 5,
  });
  assert.equal(nadiaResult.totalItems, 1);
  assert.equal(nadiaResult.items[0].user.id, 'u-nadia');
  assert.equal(nadiaResult.items[0].sponsorName, 'Karim El Fassi');

  // Filter by role
  const admins = queryAdminCustomers(SEED_USERS, SEED_ORDERS, {
    role: 'super_admin',
    page: 1,
    pageSize: 5,
  });
  assert.equal(admins.totalItems, 1);
  assert.equal(admins.items[0].user.role, 'super_admin');

  // Clamping out-of-range page after narrowing filter
  const clamped = queryAdminCustomers(SEED_USERS, SEED_ORDERS, {
    search: 'nadia',
    page: 9,
    pageSize: 5,
  });
  assert.equal(clamped.page, 1);
  assert.equal(clamped.totalPages, 1);
});
