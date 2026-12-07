import type { Order, OrderStatus } from './types';

export type OrderStatusTone = 'neutral' | 'amber' | 'blue' | 'teal' | 'emerald' | 'red';

export interface OrderStatusMeta {
  label: string;
  shortLabel: string;
  description: string;
  tone: OrderStatusTone;
  stepIndex: number | null; // 0..3 for linear fulfillment track, null for exception states
  category: 'active' | 'completed' | 'exception';
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
  pending_payment: {
    label: 'Pending Payment',
    shortLabel: 'Pending',
    description: 'Order received and awaiting payment confirmation.',
    tone: 'amber',
    stepIndex: 0,
    category: 'active',
  },
  awaiting_wire: {
    label: 'Awaiting Wire',
    shortLabel: 'Awaiting Wire',
    description: 'Waiting for bank wire transfer confirmation.',
    tone: 'amber',
    stepIndex: 0,
    category: 'active',
  },
  processing: {
    label: 'Processing',
    shortLabel: 'Processing',
    description: 'Our Casablanca atelier is preparing and packing your pieces.',
    tone: 'blue',
    stepIndex: 1,
    category: 'active',
  },
  on_hold: {
    label: 'On Hold',
    shortLabel: 'On Hold',
    description: 'Order is temporarily paused pending verification.',
    tone: 'amber',
    stepIndex: null,
    category: 'exception',
  },
  shipped: {
    label: 'Shipped',
    shortLabel: 'Shipped',
    description: 'Your parcel has been handed to the courier and is in transit.',
    tone: 'teal',
    stepIndex: 2,
    category: 'active',
  },
  delivered: {
    label: 'Delivered',
    shortLabel: 'Delivered',
    description: 'Package delivered to your shipping address.',
    tone: 'emerald',
    stepIndex: 3,
    category: 'completed',
  },
  completed: {
    label: 'Completed',
    shortLabel: 'Completed',
    description: 'Order fulfilled and closed. Thank you for collecting with ecoblueher.',
    tone: 'emerald',
    stepIndex: 3,
    category: 'completed',
  },
  cancelled: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    description: 'This order was cancelled prior to fulfillment.',
    tone: 'red',
    stepIndex: null,
    category: 'exception',
  },
  refunded: {
    label: 'Refunded',
    shortLabel: 'Refunded',
    description: 'Payment for this order has been refunded.',
    tone: 'neutral',
    stepIndex: null,
    category: 'exception',
  },
  failed: {
    label: 'Failed',
    shortLabel: 'Failed',
    description: 'Payment authorization failed. Please retry or choose another method.',
    tone: 'red',
    stepIndex: null,
    category: 'exception',
  },
};

export const FULFILLMENT_STEPS = ['Confirmed', 'Processing', 'Shipped', 'Delivered'] as const;

export interface OrderStatusChange {
  orderId: string;
  orderNumber: string;
  previousStatus: OrderStatus;
  nextStatus: OrderStatus;
}

export type OrderStatusSnapshot = Record<string, OrderStatus>;

export function getSeenOrdersStorageKey(userId: string): string {
  return `daratlas_seen_orders_v1:${userId}`;
}

export function buildOrderStatusSnapshot(
  orders: Pick<Order, 'id' | 'status'>[]
): OrderStatusSnapshot {
  const snapshot: OrderStatusSnapshot = {};
  for (const order of orders) {
    snapshot[order.id] = order.status;
  }
  return snapshot;
}

/**
 * Compares the customer's last-seen order status snapshot against their current orders.
 * Returns only orders that existed in the previous snapshot and now have a different status,
 * preventing false-positive alerts on a user's first visit or newly placed orders.
 */
export function detectOrderStatusChanges(
  previousSnapshot: OrderStatusSnapshot | null,
  currentOrders: Pick<Order, 'id' | 'number' | 'status'>[]
): OrderStatusChange[] {
  if (!previousSnapshot) return [];

  const changes: OrderStatusChange[] = [];
  for (const order of currentOrders) {
    const prev = previousSnapshot[order.id];
    if (prev && prev !== order.status) {
      changes.push({
        orderId: order.id,
        orderNumber: order.number,
        previousStatus: prev,
        nextStatus: order.status,
      });
    }
  }
  return changes;
}

export function readSeenOrderSnapshot(userId: string): OrderStatusSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getSeenOrdersStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as OrderStatusSnapshot;
  } catch {
    return null;
  }
}

export function writeSeenOrderSnapshot(userId: string, snapshot: OrderStatusSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getSeenOrdersStorageKey(userId), JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors
  }
}

export type OrderFilterTab = 'all' | 'active' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderFilterOption {
  id: OrderFilterTab;
  label: string;
}

export const ORDER_FILTER_OPTIONS: readonly OrderFilterOption[] = [
  { id: 'all', label: 'All Orders' },
  { id: 'active', label: 'Active' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled / Refunded' },
] as const;

export function matchesOrderFilter(status: OrderStatus, filter: OrderFilterTab): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'active':
      return (
        status === 'pending_payment' ||
        status === 'awaiting_wire' ||
        status === 'processing' ||
        status === 'on_hold'
      );
    case 'shipped':
      return status === 'shipped';
    case 'delivered':
      return status === 'delivered' || status === 'completed';
    case 'cancelled':
      return status === 'cancelled' || status === 'refunded' || status === 'failed';
  }
}

export function filterOrdersByTab<T extends Pick<Order, 'status'>>(
  orders: T[],
  filter: OrderFilterTab
): T[] {
  if (filter === 'all') return orders;
  return orders.filter((order) => matchesOrderFilter(order.status, filter));
}

export function countOrdersByFilter(
  orders: Pick<Order, 'status'>[]
): Record<OrderFilterTab, number> {
  const counts: Record<OrderFilterTab, number> = {
    all: orders.length,
    active: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };

  for (const order of orders) {
    if (matchesOrderFilter(order.status, 'active')) counts.active += 1;
    else if (matchesOrderFilter(order.status, 'shipped')) counts.shipped += 1;
    else if (matchesOrderFilter(order.status, 'delivered')) counts.delivered += 1;
    else if (matchesOrderFilter(order.status, 'cancelled')) counts.cancelled += 1;
  }

  return counts;
}

