import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderStatusSnapshot,
  countOrdersByFilter,
  detectOrderStatusChanges,
  filterOrdersByTab,
  matchesOrderFilter,
  ORDER_STATUS_META,
} from './order-status.ts';
import type { OrderStatus } from './types.ts';

test('ORDER_STATUS_META defines labels, tones, and descriptions for all 10 statuses', () => {
  const allStatuses: OrderStatus[] = [
    'pending_payment',
    'awaiting_wire',
    'processing',
    'on_hold',
    'shipped',
    'delivered',
    'completed',
    'cancelled',
    'refunded',
    'failed',
  ];

  for (const status of allStatuses) {
    const meta = ORDER_STATUS_META[status];
    assert.ok(meta, `Missing metadata for ${status}`);
    assert.ok(meta.label.length > 0);
    assert.ok(meta.description.length > 0);
  }
});

test('detectOrderStatusChanges returns empty array when no previous snapshot exists', () => {
  const changes = detectOrderStatusChanges(null, [
    { id: 'ord-1', number: 'DA-2026-1001', status: 'processing' },
  ]);
  assert.deepEqual(changes, []);
});

test('detectOrderStatusChanges detects single and multiple order status transitions accurately', () => {
  const initialOrders: { id: string; number: string; status: OrderStatus }[] = [
    { id: 'ord-1', number: 'DA-2026-1001', status: 'processing' },
    { id: 'ord-2', number: 'DA-2026-1002', status: 'shipped' },
    { id: 'ord-3', number: 'DA-2026-1003', status: 'completed' },
  ];

  const snapshot = buildOrderStatusSnapshot(initialOrders);

  const updatedOrders: { id: string; number: string; status: OrderStatus }[] = [
    { id: 'ord-1', number: 'DA-2026-1001', status: 'shipped' },
    { id: 'ord-2', number: 'DA-2026-1002', status: 'delivered' },
    { id: 'ord-3', number: 'DA-2026-1003', status: 'completed' },
    { id: 'ord-4', number: 'DA-2026-1004', status: 'pending_payment' },
  ];

  const changes = detectOrderStatusChanges(snapshot, updatedOrders);

  assert.equal(changes.length, 2);
  assert.deepEqual(changes[0], {
    orderId: 'ord-1',
    orderNumber: 'DA-2026-1001',
    previousStatus: 'processing',
    nextStatus: 'shipped',
  });
  assert.deepEqual(changes[1], {
    orderId: 'ord-2',
    orderNumber: 'DA-2026-1002',
    previousStatus: 'shipped',
    nextStatus: 'delivered',
  });
});

test('detectOrderStatusChanges returns empty array when order statuses are unchanged', () => {
  const orders: { id: string; number: string; status: OrderStatus }[] = [
    { id: 'ord-1', number: 'DA-2026-1001', status: 'awaiting_wire' },
  ];
  const snapshot = buildOrderStatusSnapshot(orders);
  assert.deepEqual(detectOrderStatusChanges(snapshot, orders), []);
});

test('filterOrdersByTab and countOrdersByFilter cleanly separate Active, Shipped, Delivered, and Cancelled orders', () => {
  const orders: { id: string; status: OrderStatus }[] = [
    { id: '1', status: 'pending_payment' },
    { id: '2', status: 'awaiting_wire' },
    { id: '3', status: 'processing' },
    { id: '4', status: 'on_hold' },
    { id: '5', status: 'shipped' },
    { id: '6', status: 'delivered' },
    { id: '7', status: 'completed' },
    { id: '8', status: 'cancelled' },
    { id: '9', status: 'refunded' },
    { id: '10', status: 'failed' },
  ];

  const counts = countOrdersByFilter(orders);
  assert.deepEqual(counts, {
    all: 10,
    active: 4,
    shipped: 1,
    delivered: 2,
    cancelled: 3,
  });

  assert.deepEqual(
    filterOrdersByTab(orders, 'active').map((o) => o.id),
    ['1', '2', '3', '4']
  );
  assert.deepEqual(
    filterOrdersByTab(orders, 'shipped').map((o) => o.id),
    ['5']
  );
  assert.deepEqual(
    filterOrdersByTab(orders, 'delivered').map((o) => o.id),
    ['6', '7']
  );
  assert.deepEqual(
    filterOrdersByTab(orders, 'cancelled').map((o) => o.id),
    ['8', '9', '10']
  );
  assert.equal(matchesOrderFilter('shipped', 'active'), false);
  assert.equal(matchesOrderFilter('delivered', 'delivered'), true);
});

