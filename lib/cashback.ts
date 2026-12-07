import { formatMoney, roundMoney } from './commission-engine';
import { paginateSlice, type PaginatedResult } from './customer-table-query';
import { isPendingPayoutStatus } from './payout-preferences';
import type {
  CommissionValueType,
  CurrencyCode,
  Order,
  OrderStatus,
  PayoutRequest,
  StoreSettings,
} from './types';

export type CashbackReason =
  | 'disabled'
  | 'first_order'
  | 'guest_account_required'
  | 'zero_value'
  | 'eligible';

export interface CashbackEvaluation {
  enabled: boolean;
  eligible: boolean;
  reason: CashbackReason;
  orderSequence: number;
  isFirstOrder: boolean;
  cashbackType: CommissionValueType;
  rateOrAmount: number;
  netBase: number;
  cashbackAmount: number;
}

export type CashbackSettingsSlice = Pick<
  StoreSettings,
  'cashbackEnabled' | 'cashbackType' | 'cashbackValue'
>;

const NON_QUALIFYING_ORDER_STATUSES = new Set<OrderStatus>([
  'cancelled',
  'refunded',
  'failed',
]);

/**
 * Counts prior non-cancelled/non-refunded/non-failed orders for a customer
 * (matched by userId when signed in, or normalized customerEmail).
 */
export function countCustomerQualifyingOrders(params: {
  orders: Pick<Order, 'id' | 'userId' | 'customerEmail' | 'status'>[];
  userId?: string | null;
  customerEmail?: string | null;
  excludeOrderId?: string;
}): number {
  const { orders, userId, customerEmail, excludeOrderId } = params;
  const normalizedEmail = customerEmail?.trim().toLowerCase() || '';
  if (!userId && !normalizedEmail) return 0;

  let count = 0;
  for (const order of orders) {
    if (excludeOrderId && order.id === excludeOrderId) continue;
    if (NON_QUALIFYING_ORDER_STATUSES.has(order.status)) continue;

    const matchesUser = Boolean(userId && order.userId === userId);
    const matchesEmail = Boolean(
      normalizedEmail && order.customerEmail.trim().toLowerCase() === normalizedEmail
    );
    if (matchesUser || matchesEmail) {
      count += 1;
    }
  }

  return count;
}

/**
 * Calculates customer cashback for an order:
 * - Disabled in settings => 0
 * - 1st purchase (priorQualifyingOrderCount === 0) => 0 (no cashback on first order)
 * - 2nd+ purchase (priorQualifyingOrderCount >= 1) => percentage of net order base OR fixed MAD (capped at net base)
 */
export function calculateOrderCashback(params: {
  subtotal: number;
  discount?: number;
  priorQualifyingOrderCount: number;
  settings: CashbackSettingsSlice;
  hasAccount?: boolean;
}): CashbackEvaluation {
  const { subtotal, discount = 0, priorQualifyingOrderCount, settings, hasAccount = true } = params;
  const safePrior = Math.max(0, Math.floor(priorQualifyingOrderCount));
  const orderSequence = safePrior + 1;
  const isFirstOrder = orderSequence === 1;
  const netBase = roundMoney(Math.max(0, subtotal - discount));
  const cashbackType: CommissionValueType =
    settings.cashbackType === 'fixed' ? 'fixed' : 'percentage';
  const rawValue = Number(settings.cashbackValue);
  const safeValue = Number.isFinite(rawValue) && rawValue > 0 ? rawValue : 0;
  const clampedValue =
    cashbackType === 'percentage' ? Math.min(100, safeValue) : safeValue;

  if (!settings.cashbackEnabled) {
    return {
      enabled: false,
      eligible: false,
      reason: 'disabled',
      orderSequence,
      isFirstOrder,
      cashbackType,
      rateOrAmount: clampedValue,
      netBase,
      cashbackAmount: 0,
    };
  }

  if (clampedValue <= 0 || netBase <= 0) {
    return {
      enabled: true,
      eligible: false,
      reason: 'zero_value',
      orderSequence,
      isFirstOrder,
      cashbackType,
      rateOrAmount: clampedValue,
      netBase,
      cashbackAmount: 0,
    };
  }

  if (!hasAccount) {
    return {
      enabled: true,
      eligible: false,
      reason: 'guest_account_required',
      orderSequence,
      isFirstOrder,
      cashbackType,
      rateOrAmount: clampedValue,
      netBase,
      cashbackAmount: 0,
    };
  }

  if (isFirstOrder) {
    return {
      enabled: true,
      eligible: false,
      reason: 'first_order',
      orderSequence,
      isFirstOrder: true,
      cashbackType,
      rateOrAmount: clampedValue,
      netBase,
      cashbackAmount: 0,
    };
  }

  const cashbackAmount =
    cashbackType === 'percentage'
      ? roundMoney((netBase * clampedValue) / 100)
      : roundMoney(Math.min(clampedValue, netBase));

  return {
    enabled: true,
    eligible: cashbackAmount > 0,
    reason: cashbackAmount > 0 ? 'eligible' : 'zero_value',
    orderSequence,
    isFirstOrder: false,
    cashbackType,
    rateOrAmount: clampedValue,
    netBase,
    cashbackAmount,
  };
}

/**
 * Determines whether cashback is credited to the customer wallet immediately upon order placement
 * (or waits until admin confirms wire/pending payment).
 */
export function shouldCreditCashbackImmediately(status: OrderStatus): boolean {
  return (
    status === 'processing' ||
    status === 'shipped' ||
    status === 'delivered' ||
    status === 'completed'
  );
}

/**
 * Formats a concise human-readable label for the configured cashback rule.
 */
export function formatCashbackRuleLabel(
  settings: CashbackSettingsSlice,
  currency: CurrencyCode = 'MAD'
): string {
  if (!settings.cashbackEnabled) return 'Disabled';
  const val = Number(settings.cashbackValue) || 0;
  if (val <= 0) return '0.00 MAD';
  if (settings.cashbackType === 'fixed') {
    return `${formatMoney(val, currency)} fixed`;
  }
  return `${val}%`;
}

/**
 * Sums total cashback credited to a user across their orders.
 */
export function sumCustomerCashbackEarned(
  orders: Pick<Order, 'userId' | 'customerEmail' | 'cashbackAmount' | 'cashbackStatus'>[],
  userId: string,
  userEmail?: string
): { credited: number; pending: number } {
  const normalizedEmail = userEmail?.trim().toLowerCase() || '';
  let credited = 0;
  let pending = 0;

  for (const order of orders) {
    const matchesUser =
      order.userId === userId ||
      (normalizedEmail !== '' && order.customerEmail.trim().toLowerCase() === normalizedEmail);
    if (!matchesUser) continue;
    const amount = order.cashbackAmount ?? 0;
    if (amount <= 0) continue;
    if (order.cashbackStatus === 'credited') {
      credited += amount;
    } else if (order.cashbackStatus === 'pending') {
      pending += amount;
    }
  }

  return {
    credited: roundMoney(credited),
    pending: roundMoney(pending),
  };
}

export interface CustomerCashbackStats {
  creditedTotal: number;
  pendingTotal: number;
  reversedTotal: number;
  rewardedOrderCount: number;
  qualifyingOrderCount: number;
  nextOrderNumber: number;
  isUnlocked: boolean;
  cashbackOrders: Order[];
}

/**
 * Computes comprehensive cashback statistics and order history for a customer dashboard.
 */
export function getCustomerCashbackStats(params: {
  orders: Order[];
  userId: string;
  userEmail?: string;
  settings: CashbackSettingsSlice;
}): CustomerCashbackStats {
  const { orders, userId, userEmail, settings } = params;
  const normalizedEmail = userEmail?.trim().toLowerCase() || '';

  const customerOrders = orders.filter(
    (o) =>
      o.userId === userId ||
      (normalizedEmail !== '' && o.customerEmail.trim().toLowerCase() === normalizedEmail)
  );

  const qualifyingOrderCount = countCustomerQualifyingOrders({
    orders: customerOrders,
    userId,
    customerEmail: userEmail,
  });

  let creditedTotal = 0;
  let pendingTotal = 0;
  let reversedTotal = 0;
  let rewardedOrderCount = 0;
  const cashbackOrders: Order[] = [];

  for (const order of customerOrders) {
    const amount = order.cashbackAmount ?? 0;
    if (amount <= 0) continue;
    cashbackOrders.push(order);

    if (order.cashbackStatus === 'credited') {
      creditedTotal += amount;
      rewardedOrderCount += 1;
    } else if (order.cashbackStatus === 'pending') {
      pendingTotal += amount;
      rewardedOrderCount += 1;
    } else if (order.cashbackStatus === 'reversed') {
      reversedTotal += amount;
    }
  }

  cashbackOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    creditedTotal: roundMoney(creditedTotal),
    pendingTotal: roundMoney(pendingTotal),
    reversedTotal: roundMoney(reversedTotal),
    rewardedOrderCount,
    qualifyingOrderCount,
    nextOrderNumber: qualifyingOrderCount + 1,
    isUnlocked: Boolean(settings.cashbackEnabled) && qualifyingOrderCount >= 1,
    cashbackOrders,
  };
}

export interface CashbackPayoutSummary {
  creditedCashback: number;
  pendingCashback: number;
  reversedCashback: number;
  totalEarned: number;
  requestedPayouts: number;
  approvedPayouts: number;
  outstandingLiability: number;
  paidPayouts: number;
  rewardedOrdersCount: number;
}

/**
 * Computes cashback earnings and cashback payout totals either store-wide (userId omitted)
 * or scoped to a single customer (userId and optional userEmail provided).
 */
export function calculateCashbackPayoutSummary(params: {
  orders: Pick<Order, 'userId' | 'customerEmail' | 'cashbackAmount' | 'cashbackStatus'>[];
  payoutRequests: Pick<PayoutRequest, 'userId' | 'source' | 'status' | 'amount'>[];
  userId?: string | null;
  userEmail?: string | null;
}): CashbackPayoutSummary {
  const { orders, payoutRequests, userId, userEmail } = params;
  const normalizedEmail = userEmail?.trim().toLowerCase() || '';

  let creditedCashback = 0;
  let pendingCashback = 0;
  let reversedCashback = 0;
  let rewardedOrdersCount = 0;

  for (const order of orders) {
    if (userId) {
      const matchesUser =
        order.userId === userId ||
        (normalizedEmail !== '' && order.customerEmail.trim().toLowerCase() === normalizedEmail);
      if (!matchesUser) continue;
    }

    const amount = order.cashbackAmount ?? 0;
    if (amount <= 0) continue;

    if (order.cashbackStatus === 'credited') {
      creditedCashback += amount;
      rewardedOrdersCount += 1;
    } else if (order.cashbackStatus === 'pending') {
      pendingCashback += amount;
      rewardedOrdersCount += 1;
    } else if (order.cashbackStatus === 'reversed') {
      reversedCashback += amount;
    }
  }

  let requestedPayouts = 0;
  let approvedPayouts = 0;
  let paidPayouts = 0;

  for (const req of payoutRequests) {
    if (req.source !== 'cashback') continue;
    if (userId && req.userId !== userId) continue;

    if (isPendingPayoutStatus(req.status)) {
      requestedPayouts += req.amount;
    } else if (req.status === 'approved') {
      approvedPayouts += req.amount;
    } else if (req.status === 'paid') {
      paidPayouts += req.amount;
    }
  }

  const roundedCredited = roundMoney(creditedCashback);
  const roundedPending = roundMoney(pendingCashback);
  const roundedRequested = roundMoney(requestedPayouts);
  const roundedApproved = roundMoney(approvedPayouts);

  return {
    creditedCashback: roundedCredited,
    pendingCashback: roundedPending,
    reversedCashback: roundMoney(reversedCashback),
    totalEarned: roundMoney(roundedCredited + roundedPending),
    requestedPayouts: roundedRequested,
    approvedPayouts: roundedApproved,
    outstandingLiability: roundMoney(roundedRequested + roundedApproved),
    paidPayouts: roundMoney(paidPayouts),
    rewardedOrdersCount,
  };
}

export interface CashbackOrdersQuery {
  search?: string;
  status?: 'all' | 'credited' | 'pending' | 'reversed';
  page?: number;
  pageSize?: number;
}

/**
 * Filters, sorts (newest first), and paginates orders that have a cashback amount > 0.
 */
export function queryCashbackOrders(
  orders: Order[],
  query: CashbackOrdersQuery = {}
): PaginatedResult<Order> {
  const { search = '', status = 'all', page = 1, pageSize = 5 } = query;

  let filtered = orders.filter((o) => (o.cashbackAmount ?? 0) > 0);

  if (status !== 'all') {
    filtered = filtered.filter((o) => (o.cashbackStatus ?? 'credited') === status);
  }

  const q = search.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter(
      (o) =>
        o.number.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (o.cashbackStatus ?? 'credited').toLowerCase().includes(q)
    );
  }

  const sorted = [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return paginateSlice(sorted, page, pageSize);
}

