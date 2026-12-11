import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCashbackPayoutSummary,
  calculateOrderCashback,
  calculateOrderItemCashbackMap,
  countCustomerQualifyingOrders,
  formatCashbackRuleLabel,
  getCustomerCashbackStats,
  queryCashbackOrders,
  shouldCreditCashbackImmediately,
  sumCustomerCashbackEarned,
} from './cashback';
import type { Order, PayoutRequest } from './types';

test('1st purchase never receives cashback in percentage or fixed mode', () => {
  const pctFirst = calculateOrderCashback({
    subtotal: 1000,
    discount: 0,
    priorQualifyingOrderCount: 0,
    settings: { cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 10 },
  });
  assert.equal(pctFirst.isFirstOrder, true);
  assert.equal(pctFirst.orderSequence, 1);
  assert.equal(pctFirst.eligible, false);
  assert.equal(pctFirst.reason, 'first_order');
  assert.equal(pctFirst.cashbackAmount, 0);

  const fixedFirst = calculateOrderCashback({
    subtotal: 1000,
    discount: 0,
    priorQualifyingOrderCount: 0,
    settings: { cashbackEnabled: true, cashbackType: 'fixed', cashbackValue: 50 },
  });
  assert.equal(fixedFirst.isFirstOrder, true);
  assert.equal(fixedFirst.eligible, false);
  assert.equal(fixedFirst.reason, 'first_order');
  assert.equal(fixedFirst.cashbackAmount, 0);
});

test('2nd+ purchase receives percentage cashback on net subtotal after discount', () => {
  const secondOrder = calculateOrderCashback({
    subtotal: 1000,
    discount: 100,
    priorQualifyingOrderCount: 1,
    settings: { cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 5 },
  });
  assert.equal(secondOrder.isFirstOrder, false);
  assert.equal(secondOrder.orderSequence, 2);
  assert.equal(secondOrder.eligible, true);
  assert.equal(secondOrder.reason, 'eligible');
  assert.equal(secondOrder.netBase, 900);
  assert.equal(secondOrder.cashbackAmount, 45);

  const fourthOrder = calculateOrderCashback({
    subtotal: 650,
    discount: 0,
    priorQualifyingOrderCount: 3,
    settings: { cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 7.5 },
  });
  assert.equal(fourthOrder.orderSequence, 4);
  assert.equal(fourthOrder.eligible, true);
  assert.equal(fourthOrder.cashbackAmount, 48.75);
});

test('2nd+ purchase receives fixed cashback PER PRODUCT ITEM capped at net order base', () => {
  const fourItemsFixed = calculateOrderCashback({
    subtotal: 500,
    discount: 0,
    items: [
      { quantity: 3, unitPrice: 100, total: 300 },
      { quantity: 1, unitPrice: 200, total: 200 },
    ],
    priorQualifyingOrderCount: 1,
    settings: { cashbackEnabled: true, cashbackType: 'fixed', cashbackValue: 5 },
  });
  assert.equal(fourItemsFixed.eligible, true);
  assert.equal(fourItemsFixed.itemCount, 4);
  assert.equal(fourItemsFixed.cashbackAmount, 20); // 5 MAD x 4 items = 20 MAD

  const singleItemFixed = calculateOrderCashback({
    subtotal: 500,
    discount: 0,
    priorQualifyingOrderCount: 1,
    settings: { cashbackEnabled: true, cashbackType: 'fixed', cashbackValue: 75 },
  });
  assert.equal(singleItemFixed.eligible, true);
  assert.equal(singleItemFixed.cashbackAmount, 75);

  const cappedFixed = calculateOrderCashback({
    subtotal: 40,
    discount: 0,
    itemCount: 4,
    priorQualifyingOrderCount: 2,
    settings: { cashbackEnabled: true, cashbackType: 'fixed', cashbackValue: 25 },
  });
  assert.equal(cappedFixed.eligible, true);
  assert.equal(cappedFixed.cashbackAmount, 40);
});

test('2nd+ purchase percentage cashback calculates per product line and calculateOrderItemCashbackMap splits shares', () => {
  const pctPerItem = calculateOrderCashback({
    subtotal: 600,
    discount: 60, // 10% order discount
    items: [
      { quantity: 2, unitPrice: 150, total: 300 },
      { quantity: 1, unitPrice: 300, total: 300 },
    ],
    priorQualifyingOrderCount: 2,
    settings: { cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 10 },
  });
  assert.equal(pctPerItem.eligible, true);
  assert.equal(pctPerItem.itemCount, 3);
  assert.equal(pctPerItem.cashbackAmount, 54); // 27 + 27

  const fixedShares = calculateOrderItemCashbackMap({
    subtotal: 500,
    discount: 0,
    cashbackAmount: 20,
    cashbackType: 'fixed',
    cashbackRateOrAmount: 5,
    items: [
      { productId: 'p1', title: 'Item A', sku: 'A', quantity: 3, unitPrice: 100, total: 300 },
      { productId: 'p2', title: 'Item B', sku: 'B', quantity: 1, unitPrice: 200, total: 200 },
    ],
  });
  assert.deepEqual(fixedShares, [15, 5]);
});

test('disabled cashback setting always returns 0 even on repeat orders', () => {
  const res = calculateOrderCashback({
    subtotal: 1200,
    discount: 0,
    priorQualifyingOrderCount: 4,
    settings: { cashbackEnabled: false, cashbackType: 'percentage', cashbackValue: 10 },
  });
  assert.equal(res.enabled, false);
  assert.equal(res.eligible, false);
  assert.equal(res.reason, 'disabled');
  assert.equal(res.cashbackAmount, 0);
});

test('guest checkout without customer account cannot credit cashback wallet', () => {
  const res = calculateOrderCashback({
    subtotal: 800,
    priorQualifyingOrderCount: 2,
    hasAccount: false,
    settings: { cashbackEnabled: true, cashbackType: 'fixed', cashbackValue: 50 },
  });
  assert.equal(res.eligible, false);
  assert.equal(res.reason, 'guest_account_required');
  assert.equal(res.cashbackAmount, 0);
});

test('countCustomerQualifyingOrders ignores cancelled, refunded, and failed orders', () => {
  const orders = [
    { id: 'o1', userId: 'u-1', customerEmail: 'a@example.com', status: 'cancelled' as const },
    { id: 'o2', userId: 'u-1', customerEmail: 'a@example.com', status: 'refunded' as const },
    { id: 'o3', userId: 'u-1', customerEmail: 'a@example.com', status: 'failed' as const },
    { id: 'o4', userId: 'u-1', customerEmail: 'a@example.com', status: 'completed' as const },
    { id: 'o5', userId: null, customerEmail: 'A@EXAMPLE.COM', status: 'processing' as const },
    { id: 'o6', userId: 'u-2', customerEmail: 'other@example.com', status: 'completed' as const },
  ];

  assert.equal(
    countCustomerQualifyingOrders({ orders, userId: 'u-1', customerEmail: 'a@example.com' }),
    2
  );
  assert.equal(
    countCustomerQualifyingOrders({
      orders,
      userId: 'u-1',
      customerEmail: 'a@example.com',
      excludeOrderId: 'o4',
    }),
    1
  );
  assert.equal(
    countCustomerQualifyingOrders({ orders, userId: 'u-new', customerEmail: 'new@example.com' }),
    0
  );
});

test('shouldCreditCashbackImmediately and sumCustomerCashbackEarned behave accurately', () => {
  assert.equal(shouldCreditCashbackImmediately('processing'), true);
  assert.equal(shouldCreditCashbackImmediately('delivered'), true);
  assert.equal(shouldCreditCashbackImmediately('completed'), true);
  assert.equal(shouldCreditCashbackImmediately('awaiting_wire'), false);
  assert.equal(shouldCreditCashbackImmediately('pending_payment'), false);
  assert.equal(shouldCreditCashbackImmediately('cancelled'), false);

  const summary = sumCustomerCashbackEarned(
    [
      { userId: 'u-1', customerEmail: 'a@test.ma', cashbackAmount: 50, cashbackStatus: 'credited' },
      { userId: 'u-1', customerEmail: 'a@test.ma', cashbackAmount: 25, cashbackStatus: 'pending' },
      { userId: 'u-1', customerEmail: 'a@test.ma', cashbackAmount: 40, cashbackStatus: 'reversed' },
      { userId: 'u-2', customerEmail: 'b@test.ma', cashbackAmount: 100, cashbackStatus: 'credited' },
    ],
    'u-1',
    'a@test.ma'
  );
  assert.deepEqual(summary, { credited: 50, pending: 25 });

  assert.equal(
    formatCashbackRuleLabel({ cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 5 }),
    '5% / item'
  );
  assert.equal(
    formatCashbackRuleLabel({ cashbackEnabled: true, cashbackType: 'fixed', cashbackValue: 50 }, 'MAD'),
    '50.00 MAD / item'
  );
  assert.equal(
    formatCashbackRuleLabel({ cashbackEnabled: false, cashbackType: 'fixed', cashbackValue: 50 }),
    'Disabled'
  );
});

test('getCustomerCashbackStats aggregates credited, pending, reversed totals and unlock state', () => {
  const baseOrder = (overrides: Partial<Order>): Order => ({
    id: 'ord-1',
    number: 'DA-2026-1001',
    userId: 'u-1',
    customerName: 'Omar',
    customerEmail: 'omar@daratlas.ma',
    customerPhone: '+212600000000',
    status: 'completed',
    subtotal: 500,
    discount: 0,
    shipping: 0,
    tax: 100,
    total: 600,
    currency: 'MAD',
    paymentMethod: 'cod',
    paymentStatus: 'paid',
    affiliateId: null,
    sponsorChainSnapshot: [],
    shippingAddress: {
      fullName: 'Omar',
      phone: '+212600000000',
      city: 'Casablanca',
      country: 'Morocco',
      line1: '12 Rue',
      postalCode: '20000',
    },
    items: [],
    notes: [],
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  });

  const emptyStats = getCustomerCashbackStats({
    orders: [],
    userId: 'u-1',
    userEmail: 'omar@daratlas.ma',
    settings: { cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 5 },
  });
  assert.equal(emptyStats.isUnlocked, false);
  assert.equal(emptyStats.nextOrderNumber, 1);
  assert.equal(emptyStats.creditedTotal, 0);
  assert.equal(emptyStats.rewardedOrderCount, 0);

  const orders: Order[] = [
    baseOrder({ id: 'o1', number: 'DA-1', cashbackAmount: 0, customerOrderSequence: 1, createdAt: '2026-12-01T10:00:00Z' }),
    baseOrder({ id: 'o2', number: 'DA-2', cashbackAmount: 50, cashbackStatus: 'credited', customerOrderSequence: 2, createdAt: '2026-12-02T10:00:00Z' }),
    baseOrder({ id: 'o3', number: 'DA-3', status: 'awaiting_wire', cashbackAmount: 25, cashbackStatus: 'pending', customerOrderSequence: 3, createdAt: '2026-12-04T10:00:00Z' }),
    baseOrder({ id: 'o4', number: 'DA-4', status: 'refunded', cashbackAmount: 40, cashbackStatus: 'reversed', customerOrderSequence: 4, createdAt: '2026-12-03T10:00:00Z' }),
  ];

  const stats = getCustomerCashbackStats({
    orders,
    userId: 'u-1',
    userEmail: 'omar@daratlas.ma',
    settings: { cashbackEnabled: true, cashbackType: 'percentage', cashbackValue: 5 },
  });

  assert.equal(stats.isUnlocked, true);
  assert.equal(stats.qualifyingOrderCount, 3);
  assert.equal(stats.nextOrderNumber, 4);
  assert.equal(stats.creditedTotal, 50);
  assert.equal(stats.pendingTotal, 25);
  assert.equal(stats.reversedTotal, 40);
  assert.equal(stats.rewardedOrderCount, 2);
  assert.deepEqual(
    stats.cashbackOrders.map((o) => o.id),
    ['o3', 'o4', 'o2']
  );
});

test('calculateCashbackPayoutSummary computes store-wide and per-customer cashback payouts accurately', () => {
  const orders = [
    { userId: 'u-1', customerEmail: 'u1@daratlas.ma', cashbackAmount: 50, cashbackStatus: 'credited' as const },
    { userId: 'u-1', customerEmail: 'u1@daratlas.ma', cashbackAmount: 30, cashbackStatus: 'pending' as const },
    { userId: 'u-1', customerEmail: 'u1@daratlas.ma', cashbackAmount: 20, cashbackStatus: 'reversed' as const },
    { userId: 'u-2', customerEmail: 'u2@daratlas.ma', cashbackAmount: 120, cashbackStatus: 'credited' as const },
  ];

  const payoutRequests: Pick<PayoutRequest, 'userId' | 'source' | 'status' | 'amount'>[] = [
    { userId: 'u-1', source: 'cashback', status: 'pending', amount: 25 },
    { userId: 'u-1', source: 'cashback', status: 'approved', amount: 15 },
    { userId: 'u-1', source: 'cashback', status: 'paid', amount: 10 },
    { userId: 'u-1', source: 'cashback', status: 'declined', amount: 100 },
    { userId: 'u-1', source: 'affiliate', status: 'paid', amount: 500 },
    { userId: 'u-2', source: 'cashback', status: 'requested', amount: 60 },
    { userId: 'u-2', source: 'cashback', status: 'paid', amount: 40 },
  ];

  const storeWide = calculateCashbackPayoutSummary({ orders, payoutRequests });
  assert.equal(storeWide.creditedCashback, 170);
  assert.equal(storeWide.pendingCashback, 30);
  assert.equal(storeWide.reversedCashback, 20);
  assert.equal(storeWide.totalEarned, 200);
  assert.equal(storeWide.requestedPayouts, 85);
  assert.equal(storeWide.approvedPayouts, 15);
  assert.equal(storeWide.outstandingLiability, 100);
  assert.equal(storeWide.paidPayouts, 50);
  assert.equal(storeWide.rewardedOrdersCount, 3);

  const u1Only = calculateCashbackPayoutSummary({
    orders,
    payoutRequests,
    userId: 'u-1',
    userEmail: 'u1@daratlas.ma',
  });
  assert.equal(u1Only.creditedCashback, 50);
  assert.equal(u1Only.pendingCashback, 30);
  assert.equal(u1Only.totalEarned, 80);
  assert.equal(u1Only.requestedPayouts, 25);
  assert.equal(u1Only.approvedPayouts, 15);
  assert.equal(u1Only.outstandingLiability, 40);
  assert.equal(u1Only.paidPayouts, 10);
  assert.equal(u1Only.rewardedOrdersCount, 2);
});

test('queryCashbackOrders filters by search, status, sorts newest first, and paginates', () => {
  const makeOrder = (overrides: Partial<Order>): Order => ({
    id: 'ord',
    number: 'DA-2026-1000',
    userId: 'u-1',
    customerName: 'Nadia Benali',
    customerEmail: 'nadia@daratlas.ma',
    customerPhone: '+212600000000',
    status: 'completed',
    subtotal: 500,
    discount: 0,
    shipping: 0,
    tax: 100,
    total: 600,
    currency: 'MAD',
    paymentMethod: 'cod',
    paymentStatus: 'paid',
    affiliateId: null,
    sponsorChainSnapshot: [],
    shippingAddress: {
      fullName: 'Nadia Benali',
      phone: '+212600000000',
      city: 'Casablanca',
      country: 'Morocco',
      line1: '12 Rue',
      postalCode: '20000',
    },
    items: [],
    notes: [],
    createdAt: '2026-12-01T10:00:00Z',
    ...overrides,
  });

  const orders: Order[] = [
    makeOrder({ id: 'o0', number: 'DA-0', cashbackAmount: 0, createdAt: '2026-12-01T10:00:00Z' }),
    makeOrder({ id: 'o1', number: 'DA-101', cashbackAmount: 25, cashbackStatus: 'credited', createdAt: '2026-12-02T10:00:00Z' }),
    makeOrder({ id: 'o2', number: 'DA-102', customerName: 'Karim El Fassi', customerEmail: 'admin@daratlas.ma', cashbackAmount: 30, cashbackStatus: 'pending', createdAt: '2026-12-05T10:00:00Z' }),
    makeOrder({ id: 'o3', number: 'DA-103', cashbackAmount: 45, cashbackStatus: 'reversed', createdAt: '2026-12-04T10:00:00Z' }),
  ];

  const allRes = queryCashbackOrders(orders, { page: 1, pageSize: 2 });
  assert.equal(allRes.totalItems, 3);
  assert.equal(allRes.totalPages, 2);
  assert.deepEqual(allRes.items.map((o) => o.id), ['o2', 'o3']);

  const page2 = queryCashbackOrders(orders, { page: 2, pageSize: 2 });
  assert.deepEqual(page2.items.map((o) => o.id), ['o1']);

  const pendingOnly = queryCashbackOrders(orders, { status: 'pending' });
  assert.deepEqual(pendingOnly.items.map((o) => o.id), ['o2']);

  const searchRes = queryCashbackOrders(orders, { search: 'karim' });
  assert.deepEqual(searchRes.items.map((o) => o.id), ['o2']);
});


