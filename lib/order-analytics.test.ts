import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderStatusDistribution } from './order-analytics';
import { SEED_ORDERS } from './seed';

test('buildOrderStatusDistribution filters strictly to the last 30 days and aggregates counts, shares, and revenue', () => {
  const ref = new Date('2026-12-07T12:00:00Z');
  const result = buildOrderStatusDistribution(SEED_ORDERS, {
    days: 30,
    referenceDate: ref,
    fallbackToLatestOrder: false,
  });

  // ord-1001 is 2026-11-05 (32 days earlier), so 7 of 8 seeded orders fall within the 30-day window
  assert.equal(result.totalOrders, 7);
  assert.equal(result.anchoredToLatestOrder, false);

  const byStatus = new Map(result.items.map((item) => [item.status, item]));
  assert.equal(byStatus.get('completed'), undefined);
  assert.equal(byStatus.get('delivered')?.count, 2);
  assert.equal(byStatus.get('shipped')?.count, 2);
  assert.equal(byStatus.get('processing')?.count, 2);
  assert.equal(byStatus.get('awaiting_wire')?.count, 1);

  assert.equal(byStatus.get('delivered')?.revenue, 1863 + 1416);
  assert.equal(byStatus.get('awaiting_wire')?.revenue, 2988);
  assert.equal(Math.round(result.items.reduce((sum, i) => sum + i.percentage, 0)), 100);
});

test('buildOrderStatusDistribution excludes future-dated orders when fallback is disabled and handles empty input', () => {
  const ref = new Date('2026-12-07T00:00:00Z');
  const sample = [
    { status: 'processing' as const, total: 500, createdAt: '2026-12-01T10:00:00Z' },
    { status: 'cancelled' as const, total: 200, createdAt: '2026-12-10T10:00:00Z' }, // future
    { status: 'completed' as const, total: 900, createdAt: '2026-10-01T10:00:00Z' }, // >30 days old
  ];

  const strict = buildOrderStatusDistribution(sample, {
    days: 30,
    referenceDate: ref,
    fallbackToLatestOrder: false,
  });
  assert.equal(strict.totalOrders, 1);
  assert.equal(strict.items.length, 1);
  assert.equal(strict.items[0].status, 'processing');
  assert.equal(strict.items[0].percentage, 100);

  const empty = buildOrderStatusDistribution([], { referenceDate: ref });
  assert.equal(empty.totalOrders, 0);
  assert.equal(empty.totalRevenue, 0);
  assert.deepEqual(empty.items, []);
});

test('buildOrderStatusDistribution anchors to latest order when clock is far from historical orders and fallback is enabled', () => {
  const futureClock = new Date('2027-06-01T00:00:00Z');
  const result = buildOrderStatusDistribution(SEED_ORDERS, {
    days: 30,
    referenceDate: futureClock,
    fallbackToLatestOrder: true,
  });

  // Latest seed order is 2026-11-30; 30 days back includes 2026-11-05 through 2026-11-30 (all 8 orders)
  assert.equal(result.anchoredToLatestOrder, true);
  assert.equal(result.totalOrders, 8);
  assert.equal(result.items.some((i) => i.status === 'completed'), true);
});
