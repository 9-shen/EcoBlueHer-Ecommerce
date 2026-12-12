'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  Coins,
  Eye,
  Landmark,
  Package,
  PackageCheck,
  PauseCircle,
  RotateCcw,
  RotateCw,
  Search,
  Truck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { TablePagination } from '@/components/ui/TablePagination';
import { queryAccountOrders } from '@/lib/account-table-query';
import { countCustomerQualifyingOrders, formatCashbackRuleLabel } from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import { getOrderProductPreviews } from '@/lib/order-detail';
import {
  buildOrderStatusSnapshot,
  countOrdersByFilter,
  detectOrderStatusChanges,
  ORDER_FILTER_OPTIONS,
  ORDER_STATUS_META,
  readSeenOrderSnapshot,
  writeSeenOrderSnapshot,
  type OrderFilterTab,
  type OrderStatusChange,
  type OrderStatusTone,
} from '@/lib/order-status';
import { useApp } from '@/lib/store';
import { formatPaymentMethodLabel } from '@/lib/wallet-payment';
import type { OrderStatus } from '@/lib/types';

interface OrderStatusToast extends OrderStatusChange {
  toastId: string;
}

const TONE_BADGE_CLASSES: Record<OrderStatusTone, string> = {
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  blue: 'bg-sky-50 text-sky-900 border-sky-200',
  teal: 'bg-teal-50 text-teal-900 border-teal-200',
  emerald: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  red: 'bg-red-50 text-red-900 border-red-200',
  neutral: 'bg-slate-100 text-slate-800 border-slate-200',
};

const TONE_DOT_CLASSES: Record<OrderStatusTone, string> = {
  amber: 'bg-amber-500',
  blue: 'bg-sky-600',
  teal: 'bg-teal-700',
  emerald: 'bg-emerald-600',
  red: 'bg-red-600',
  neutral: 'bg-slate-500',
};

function StatusIcon({ status, className = 'w-3.5 h-3.5' }: { status: OrderStatus; className?: string }) {
  switch (status) {
    case 'pending_payment':
      return <Clock className={className} />;
    case 'awaiting_wire':
      return <Landmark className={className} />;
    case 'processing':
      return <Package className={className} />;
    case 'on_hold':
      return <PauseCircle className={className} />;
    case 'shipped':
      return <Truck className={className} />;
    case 'delivered':
      return <PackageCheck className={className} />;
    case 'completed':
      return <CheckCircle2 className={className} />;
    case 'cancelled':
      return <XCircle className={className} />;
    case 'refunded':
      return <RotateCcw className={className} />;
    case 'failed':
      return <AlertTriangle className={className} />;
  }
}

export default function AccountOrdersPage() {
  const { hydrated, state, currentUser, currency, addToCart, addToWholesaleCart } = useApp();
  const [filter, setFilter] = useState<OrderFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [toasts, setToasts] = useState<OrderStatusToast[]>([]);
  const [recentChanges, setRecentChanges] = useState<Record<string, OrderStatusChange>>({});
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const userId = currentUser?.id ?? null;
  const userEmail = currentUser?.email.toLowerCase() ?? '';

  const myOrders = useMemo(() => {
    if (!userId) return [];
    return state.orders.filter(
      (o) => o.userId === userId || o.customerEmail.toLowerCase() === userEmail
    );
  }, [state.orders, userId, userEmail]);

  const ordersSignature = useMemo(
    () => myOrders.map((o) => `${o.id}:${o.status}`).join('|'),
    [myOrders]
  );

  const dismissToast = (toastId: string) => {
    const existingTimer = timersRef.current.get(toastId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(toastId);
    }
    setToasts((prev) => prev.filter((t) => t.toastId !== toastId));
  };

  const dismissAllToasts = () => {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
    setToasts([]);
  };

  useEffect(() => {
    if (!hydrated || !userId) return;

    let active = true;
    const currentOrdersSnapshot = ordersSignature
      ? ordersSignature.split('|').map((entry) => {
          const [id, status] = entry.split(':');
          const matched = myOrders.find((o) => o.id === id);
          return {
            id,
            number: matched?.number ?? id,
            status: status as OrderStatus,
          };
        })
      : [];

    queueMicrotask(() => {
      if (!active) return;

      const previousSnapshot = readSeenOrderSnapshot(userId);
      const changes = detectOrderStatusChanges(previousSnapshot, currentOrdersSnapshot);
      const nextSnapshot = buildOrderStatusSnapshot(currentOrdersSnapshot);
      writeSeenOrderSnapshot(userId, nextSnapshot);

      if (changes.length === 0) return;

      const createdAt = Date.now();
      const incomingToasts: OrderStatusToast[] = changes.map((change, idx) => ({
        ...change,
        toastId: `${change.orderId}-${change.nextStatus}-${createdAt}-${idx}`,
      }));

      setRecentChanges((prev) => {
        const next = { ...prev };
        for (const change of changes) {
          next[change.orderId] = change;
        }
        return next;
      });

      setToasts((prev) => [...incomingToasts, ...prev].slice(0, 5));

      for (const item of incomingToasts) {
        const timer = setTimeout(() => {
          timersRef.current.delete(item.toastId);
          setToasts((prev) => prev.filter((t) => t.toastId !== item.toastId));
        }, 8000);
        timersRef.current.set(item.toastId, timer);
      }
    });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, userId, ordersSignature]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const pagedOrders = useMemo(
    () =>
      queryAccountOrders(myOrders, {
        statusTab: filter,
        search: searchQuery,
        paymentMethod: paymentFilter,
        page,
        pageSize,
      }),
    [myOrders, filter, searchQuery, paymentFilter, page, pageSize]
  );

  if (!currentUser) return null;

  const counts = countOrdersByFilter(myOrders);
  const qualifyingOrderCount = countCustomerQualifyingOrders({
    orders: state.orders,
    userId: currentUser.id,
    customerEmail: currentUser.email,
  });
  const activeFilterLabel =
    ORDER_FILTER_OPTIONS.find((opt) => opt.id === filter)?.label ?? 'All Orders';
  const hasSecondaryFilters = searchQuery.trim().length > 0 || paymentFilter !== 'all';
  const recentChangesList = Object.values(recentChanges);

  return (
    <div className="space-y-6">
      {/* Order Status Change Toast Notification Stack */}
      <div
        aria-live="polite"
        aria-label="Order status notifications"
        className="fixed top-20 right-5 z-40 w-[min(24rem,calc(100vw-2.5rem))] flex flex-col gap-2.5 pointer-events-none"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const prevMeta = ORDER_STATUS_META[item.previousStatus];
            const nextMeta = ORDER_STATUS_META[item.nextStatus];
            return (
              <motion.div
                key={item.toastId}
                role="status"
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                className="pointer-events-auto bg-white border border-slate-200 rounded-xl shadow-lg p-4"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 inline-flex items-center justify-center w-8 h-8 rounded-lg border shrink-0 ${
                      TONE_BADGE_CLASSES[nextMeta.tone]
                    }`}
                  >
                    <StatusIcon status={item.nextStatus} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-mono font-semibold text-slate-900">
                        Order {item.orderNumber}
                      </p>
                      <button
                        type="button"
                        onClick={() => dismissToast(item.toastId)}
                        aria-label={`Dismiss status alert for ${item.orderNumber}`}
                        className="p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-800">
                      <span className="text-slate-500">{prevMeta.shortLabel}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <span className="text-teal-900 font-semibold">{nextMeta.label}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      {nextMeta.description}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {toasts.length > 1 && (
          <div className="flex justify-end pointer-events-auto">
            <button
              type="button"
              onClick={dismissAllToasts}
              className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 rounded-md shadow-sm cursor-pointer"
            >
              Dismiss all ({toasts.length})
            </button>
          </div>
        )}
      </div>

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">My Orders</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Open any order to view full product photos, quantities, delivery details, cashback
            rewards, and live fulfillment progress.
          </p>
          {state.settings.cashbackEnabled && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              {qualifyingOrderCount >= 1
                ? `Cashback unlocked: your next order earns ${formatCashbackRuleLabel(state.settings, currency)} into your wallet.`
                : `Place your 1st order to unlock ${formatCashbackRuleLabel(state.settings, currency)} cashback starting from your 2nd order.`}
            </p>
          )}
        </div>

        {recentChangesList.length > 0 && (
          <button
            type="button"
            onClick={() => setRecentChanges({})}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>
              {recentChangesList.length} status{' '}
              {recentChangesList.length === 1 ? 'update' : 'updates'} · Mark read
            </span>
          </button>
        )}
      </div>

      {/* Filter Tabs, Search & Payment Filter */}
      {myOrders.length > 0 && (
        <div className="border-b border-slate-200 pb-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Mobile status dropdown */}
            <div className="sm:hidden w-full">
              <label htmlFor="orders-status-filter" className="sr-only">
                Filter orders by status
              </label>
              <select
                id="orders-status-filter"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value as OrderFilterTab);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-sm font-medium text-slate-800 bg-white border border-slate-200 rounded-md"
              >
                {ORDER_FILTER_OPTIONS.map((tab) => (
                  <option key={tab.id} value={tab.id}>
                    {tab.label} ({counts[tab.id]})
                  </option>
                ))}
              </select>
            </div>

            {/* Desktop / tablet tab bar */}
            <div
              role="tablist"
              aria-label="Filter orders by status"
              className="hidden sm:flex flex-wrap items-center gap-1.5"
            >
              {ORDER_FILTER_OPTIONS.map((tab) => {
                const selected = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => {
                      setFilter(tab.id);
                      setPage(1);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}{' '}
                    <span
                      className={`ml-1 font-mono ${selected ? 'text-slate-300' : 'text-slate-400'}`}
                    >
                      {counts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search & Payment Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search order # or item..."
                  aria-label="Search my orders"
                  className="pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-48 focus:outline-none focus:border-teal-700"
                />
              </div>
              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter orders by payment method"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              >
                <option value="all">All Payment Methods</option>
                <option value="wallet">Wallet Balance</option>
                <option value="youcan_pay">YouCan Pay</option>
                <option value="cod">Cash on Delivery</option>
                <option value="wire">Bank Wire</option>
                <option value="paypal">PayPal</option>
              </select>
              {hasSecondaryFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPaymentFilter('all');
                    setPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Orders Table (Backend-Style) */}
      {myOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900">No orders yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Once you place an order, real-time fulfillment badges and detailed order tables will
            appear here.
          </p>
          <Link
            href="/shop"
            className="mt-4 inline-flex px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
          >
            Shop Collection
          </Link>
        </div>
      ) : pagedOrders.items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">
            No orders found in <span className="font-medium text-slate-900">{activeFilterLabel}</span>
            {hasSecondaryFilters ? ' matching your search filters' : ''}.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setSearchQuery('');
              setPaymentFilter('all');
              setPage(1);
            }}
            className="px-3.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-800 hover:text-teal-800 rounded-md cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          data-testid="client-orders-table-card"
          className="bg-white border border-slate-200 rounded-xl overflow-hidden"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" data-testid="client-orders-table">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-3 font-medium">Products</th>
                  <th className="py-3 px-3 font-medium">Items</th>
                  <th className="py-3 px-3 font-medium">Payment</th>
                  <th className="py-3 px-3 font-medium">Cashback</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedOrders.items.map((order) => {
                  const meta = ORDER_STATUS_META[order.status];
                  const change = recentChanges[order.id];
                  const previews = getOrderProductPreviews(order, state.products);
                  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
                  const firstProduct = previews[0];
                  const extraProductsCount = Math.max(0, previews.length - 1);

                  return (
                    <tr
                      key={order.id}
                      data-testid={`client-order-row-${order.id}`}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        change ? 'bg-teal-50/30' : ''
                      }`}
                    >
                      {/* Order # & Date */}
                      <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Link
                            href={`/account/orders/${order.id}`}
                            className="font-mono text-xs font-semibold text-teal-800 hover:underline"
                          >
                            {order.number}
                          </Link>
                          {change && (
                            <span
                              title={`Updated from ${ORDER_STATUS_META[change.previousStatus].label}`}
                              className="inline-block w-2 h-2 rounded-full bg-teal-600"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-xs text-slate-500 font-mono">
                            {order.createdAt.slice(0, 10)}
                          </span>
                          {order.orderType === 'wholesale' && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                              Wholesale
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Products Preview with Featured Image */}
                      <td className="py-3.5 px-3 align-middle min-w-[200px] max-w-[260px]">
                        {firstProduct ? (
                          <div className="flex items-center gap-2.5">
                            <div className="relative flex items-center shrink-0">
                              <Link
                                href={`/account/orders/${order.id}`}
                                className="w-10 h-10 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 block"
                              >
                                <SafeImage
                                  src={firstProduct.imageSrc}
                                  alt={firstProduct.title}
                                  className="w-full h-full object-cover"
                                />
                              </Link>
                              {previews[1] && (
                                <div className="w-7 h-7 rounded-md overflow-hidden border-2 border-white bg-slate-100 -ml-2.5 shadow-xs shrink-0">
                                  <SafeImage
                                    src={previews[1].imageSrc}
                                    alt={previews[1].title}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/account/orders/${order.id}`}
                                className="text-xs font-medium text-slate-900 hover:text-teal-800 line-clamp-1"
                              >
                                {firstProduct.title}
                              </Link>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                                <span className="font-mono text-slate-700">
                                  × {firstProduct.quantity}
                                </span>
                                {firstProduct.variationLabel && (
                                  <span className="truncate max-w-[120px]">
                                    · {firstProduct.variationLabel}
                                  </span>
                                )}
                                {extraProductsCount > 0 && (
                                  <span className="font-medium text-teal-800 whitespace-nowrap">
                                    +{extraProductsCount} more
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">No items</span>
                        )}
                      </td>

                      {/* Total Quantity */}
                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        <p className="text-xs font-mono font-semibold text-slate-800">
                          {totalQty} {totalQty === 1 ? 'unit' : 'units'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {order.items.length} {order.items.length === 1 ? 'product' : 'products'}
                        </p>
                      </td>

                      {/* Payment */}
                      <td className="py-3.5 px-3 align-middle whitespace-nowrap text-xs">
                        <span className="font-medium text-slate-800 block">
                          {formatPaymentMethodLabel(order.paymentMethod)}
                        </span>
                        <span className="text-[11px] text-slate-500 capitalize">
                          {order.paymentStatus.replace('_', ' ')}
                        </span>
                        {(order.walletAmountUsed ?? 0) > 0 && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-teal-800 font-mono">
                            <Wallet className="w-3 h-3" />
                            {formatMoney(order.walletAmountUsed!, currency)}
                          </span>
                        )}
                      </td>

                      {/* Cashback */}
                      <td className="py-3.5 px-3 align-middle whitespace-nowrap text-xs">
                        {(order.cashbackAmount ?? 0) > 0 ? (
                          <div>
                            <p className="font-mono font-semibold text-teal-800">
                              {order.cashbackStatus === 'reversed' ? '' : '+'}
                              {formatMoney(order.cashbackAmount!, currency)}
                            </p>
                            <p className="text-[11px] text-slate-500 capitalize">
                              {order.cashbackStatus ?? 'credited'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono">—</span>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-3 align-middle whitespace-nowrap">
                        <span
                          data-testid={`order-status-badge-${order.id}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium border rounded-full whitespace-nowrap ${
                            TONE_BADGE_CLASSES[meta.tone]
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-1.5 h-1.5 rounded-full ${TONE_DOT_CLASSES[meta.tone]}`}
                          />
                          <StatusIcon status={order.status} className="w-3.5 h-3.5" />
                          {meta.label}
                        </span>
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-3 align-middle text-right whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(order.total, currency)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            href={`/account/orders/${order.id}`}
                            data-testid={`client-order-details-link-${order.id}`}
                            aria-label={`View details for order ${order.number}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-800 hover:text-teal-800 rounded-md"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Details
                          </Link>
                          <button
                            type="button"
                            title="Reorder items"
                            aria-label={`Reorder items from order ${order.number}`}
                            onClick={() => {
                              if (order.orderType === 'wholesale') {
                                order.items.forEach((item) =>
                                  addToWholesaleCart(item.productId, item.quantity, item.variationId)
                                );
                              } else {
                                order.items.forEach((item) =>
                                  addToCart(item.productId, item.quantity, item.variationId)
                                );
                              }
                            }}
                            className="inline-flex items-center justify-center p-1.5 2xl:px-2.5 text-xs font-medium text-slate-600 border border-slate-200 hover:border-slate-400 hover:text-slate-900 rounded-md cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                            <span className="hidden 2xl:inline 2xl:ml-1">Reorder</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <TablePagination
            meta={pagedOrders}
            onPageChange={setPage}
            onPageSizeChange={(n) => {
              setPageSize(n);
              setPage(1);
            }}
            testId="account-orders-pagination"
          />
        </div>
      )}
    </div>
  );
}
