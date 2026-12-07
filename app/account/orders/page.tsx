'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Coins,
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
import { TablePagination } from '@/components/ui/TablePagination';
import { queryAccountOrders } from '@/lib/account-table-query';
import { countCustomerQualifyingOrders, formatCashbackRuleLabel } from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import {
  buildOrderStatusSnapshot,
  countOrdersByFilter,
  detectOrderStatusChanges,
  FULFILLMENT_STEPS,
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
  const [pageSize, setPageSize] = useState(5);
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

  // Primitive signature so effect only reacts when an order is added or its status changes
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

  // Detect order status transitions against last-seen localStorage snapshot (supports cross-tab & same-tab updates)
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
            Track live order fulfillment statuses, review courier notes, and reorder pieces in one
            click.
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

      {/* Filter Tabs (Desktop/Tablet), Search & Payment Filter */}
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

      {myOrders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-slate-900">No orders yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Once you place an order, real-time fulfillment badges and status alerts will appear here.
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
        <div className="space-y-4">
          {pagedOrders.items.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const change = recentChanges[order.id];
            const latestNote = order.notes[order.notes.length - 1];

            return (
              <article
                key={order.id}
                className={`bg-white rounded-xl p-6 border transition-colors ${
                  change ? 'border-teal-600/70 ring-1 ring-teal-600/15' : 'border-slate-200'
                }`}
              >
                {/* Status Updated Banner (only shown when order transitioned since last view) */}
                {change && (
                  <div className="mb-4 px-3.5 py-2.5 bg-teal-50/80 border border-teal-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-teal-950">
                      <span className="inline-flex items-center gap-1 font-semibold text-teal-900">
                        <Bell className="w-3.5 h-3.5" />
                        Status Updated
                      </span>
                      <span className="text-teal-700">·</span>
                      <span className="text-slate-600">
                        {ORDER_STATUS_META[change.previousStatus].label}
                      </span>
                      <ArrowRight className="w-3 h-3 text-teal-700" />
                      <span className="font-semibold text-teal-950">
                        {ORDER_STATUS_META[change.nextStatus].label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setRecentChanges((prev) => {
                          const next = { ...prev };
                          delete next[order.id];
                          return next;
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-900 hover:text-teal-700 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Got it
                    </button>
                  </div>
                )}

                {/* Order Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <p className="font-mono text-sm font-semibold text-slate-900">
                        {order.number}
                      </p>
                      {order.orderType === 'wholesale' && (
                        <span className="text-xs font-medium text-teal-800">
                          · Wholesale Order
                        </span>
                      )}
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
                    </div>
                    <p className="text-xs text-slate-500">
                      Placed {order.createdAt.slice(0, 10)} ·{' '}
                      {formatPaymentMethodLabel(order.paymentMethod)} · {meta.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-mono tabular-nums text-base font-semibold text-slate-900">
                      {formatMoney(order.total, currency)}
                    </span>
                    <button
                      type="button"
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-800 hover:text-teal-800 rounded-md cursor-pointer whitespace-nowrap"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Reorder
                    </button>
                  </div>
                </div>

                {/* Fulfillment Progress Stepper for non-exception orders */}
                {meta.stepIndex !== null && (
                  <div className="py-4 border-b border-slate-100">
                    <ol className="grid grid-cols-4 gap-2" aria-label="Order fulfillment progress">
                      {FULFILLMENT_STEPS.map((step, idx) => {
                        const reached = idx <= meta.stepIndex!;
                        const isCurrent = idx === meta.stepIndex;
                        return (
                          <li key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                reached ? 'bg-teal-800' : 'bg-slate-100'
                              }`}
                            />
                            <p
                              className={`text-[11px] font-medium ${
                                isCurrent
                                  ? 'text-teal-900 font-semibold'
                                  : reached
                                    ? 'text-slate-700'
                                    : 'text-slate-400'
                              }`}
                            >
                              {step}
                            </p>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}

                {/* Order Line Items */}
                <ul className="mt-4 space-y-2 text-sm">
                  {order.items.map((item, idx) => (
                    <li
                      key={`${item.productId}-${item.variationId ?? idx}`}
                      className="flex justify-between gap-4 text-slate-700"
                    >
                      <span>
                        {item.title} × {item.quantity}
                      </span>
                      <span className="font-mono tabular-nums whitespace-nowrap">
                        {formatMoney(item.total, currency)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Wallet Payment Applied Summary */}
                {(order.walletAmountUsed ?? 0) > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <Wallet className="w-3.5 h-3.5 text-teal-800 shrink-0" />
                      Paid from Wallet Balance
                      {order.walletRefunded ? ' (Refunded to wallet)' : ''}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatMoney(order.walletAmountUsed!, currency)}
                    </span>
                  </div>
                )}

                {/* Cashback Reward Summary */}
                {(order.cashbackAmount ?? 0) > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-teal-800">
                      <Coins className="w-3.5 h-3.5 shrink-0" />
                      Cashback Reward (Order #{order.customerOrderSequence ?? 2} ·{' '}
                      <span className="capitalize">{order.cashbackStatus ?? 'credited'}</span>)
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-teal-800">
                      {order.cashbackStatus === 'reversed' ? '' : '+'}
                      {formatMoney(order.cashbackAmount!, currency)}
                    </span>
                  </div>
                )}

                {/* Latest Atelier / Admin Note */}
                {latestNote && (
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-baseline justify-between gap-2 text-xs text-slate-500">
                    <p>
                      <span className="font-medium text-slate-700">{latestNote.author}:</span>{' '}
                      {latestNote.text}
                    </p>
                    <span className="font-mono text-[11px] text-slate-400">
                      {latestNote.createdAt.slice(0, 10)}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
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
        </div>
      )}
    </div>
  );
}
