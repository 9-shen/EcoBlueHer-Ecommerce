import type { Order, OrderStatus } from './types';

export interface OrderStatusMeta {
  status: OrderStatus;
  label: string;
  color: string;
  order: number;
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
  completed: { status: 'completed', label: 'Completed', color: '#0f766e', order: 1 },
  delivered: { status: 'delivered', label: 'Delivered', color: '#14b8a6', order: 2 },
  shipped: { status: 'shipped', label: 'Shipped', color: '#0284c7', order: 3 },
  processing: { status: 'processing', label: 'Processing', color: '#d97706', order: 4 },
  awaiting_wire: { status: 'awaiting_wire', label: 'Awaiting Wire', color: '#6366f1', order: 5 },
  pending_payment: { status: 'pending_payment', label: 'Pending Payment', color: '#f59e0b', order: 6 },
  on_hold: { status: 'on_hold', label: 'On Hold', color: '#64748b', order: 7 },
  cancelled: { status: 'cancelled', label: 'Cancelled', color: '#dc2626', order: 8 },
  refunded: { status: 'refunded', label: 'Refunded', color: '#e11d48', order: 9 },
  failed: { status: 'failed', label: 'Failed', color: '#991b1b', order: 10 },
};

export interface OrderStatusDistributionDatum {
  status: OrderStatus;
  label: string;
  count: number;
  percentage: number;
  revenue: number;
  color: string;
}

export interface OrderStatusDistributionResult {
  days: number;
  totalOrders: number;
  totalRevenue: number;
  windowStartIso: string;
  windowEndIso: string;
  anchoredToLatestOrder: boolean;
  items: OrderStatusDistributionDatum[];
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseValidTimestamp(iso: string): number | null {
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : null;
}

/**
 * Computes the distribution of orders by status over a rolling N-day window (default 30 days).
 * If `fallbackToLatestOrder` is true and no orders fall in `[referenceDate - days, referenceDate]`
 * while valid orders exist (for example when inspecting historical seed data on a different clock),
 * the window automatically anchors to the latest recorded order date.
 */
export function buildOrderStatusDistribution(
  orders: Pick<Order, 'status' | 'total' | 'createdAt'>[],
  options?: {
    days?: number;
    referenceDate?: Date;
    fallbackToLatestOrder?: boolean;
  }
): OrderStatusDistributionResult {
  const days = Math.max(1, Math.round(options?.days ?? 30));
  const referenceDate = options?.referenceDate ?? new Date();
  const fallbackToLatestOrder = options?.fallbackToLatestOrder ?? true;

  let endMs = referenceDate.getTime();
  let startMs = endMs - days * MS_PER_DAY;
  let anchoredToLatestOrder = false;

  const datedOrders = orders
    .map((order) => ({ order, ts: parseValidTimestamp(order.createdAt) }))
    .filter((entry): entry is { order: Pick<Order, 'status' | 'total' | 'createdAt'>; ts: number } => entry.ts !== null);

  let inWindow = datedOrders.filter(({ ts }) => ts >= startMs && ts <= endMs);

  if (inWindow.length === 0 && fallbackToLatestOrder && datedOrders.length > 0) {
    const latestTs = datedOrders.reduce((max, cur) => (cur.ts > max ? cur.ts : max), datedOrders[0].ts);
    endMs = latestTs;
    startMs = endMs - days * MS_PER_DAY;
    anchoredToLatestOrder = true;
    inWindow = datedOrders.filter(({ ts }) => ts >= startMs && ts <= endMs);
  }

  const totalOrders = inWindow.length;
  const totalRevenue = inWindow.reduce((sum, { order }) => sum + (Number.isFinite(order.total) ? order.total : 0), 0);

  const buckets = new Map<OrderStatus, { count: number; revenue: number }>();
  for (const { order } of inWindow) {
    const prev = buckets.get(order.status) ?? { count: 0, revenue: 0 };
    buckets.set(order.status, {
      count: prev.count + 1,
      revenue: prev.revenue + (Number.isFinite(order.total) ? order.total : 0),
    });
  }

  const items: OrderStatusDistributionDatum[] = Array.from(buckets.entries())
    .map(([status, stats]) => {
      const meta = ORDER_STATUS_META[status] ?? {
        status,
        label: status.replace(/_/g, ' '),
        color: '#64748b',
        order: 99,
      };
      const percentage = totalOrders > 0 ? Math.round((stats.count / totalOrders) * 1000) / 10 : 0;
      return {
        status,
        label: meta.label,
        count: stats.count,
        percentage,
        revenue: Math.round(stats.revenue * 100) / 100,
        color: meta.color,
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return (ORDER_STATUS_META[a.status]?.order ?? 99) - (ORDER_STATUS_META[b.status]?.order ?? 99);
    });

  return {
    days,
    totalOrders,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    windowStartIso: new Date(startMs).toISOString(),
    windowEndIso: new Date(endMs).toISOString(),
    anchoredToLatestOrder,
    items,
  };
}

export function formatShortDateWindow(startIso: string, endIso: string): string {
  const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Last 30 days';
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}
