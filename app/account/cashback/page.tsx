'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Gift,
  RotateCcw,
  Search,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { TablePagination } from '@/components/ui/TablePagination';
import {
  calculateOrderCashback,
  formatCashbackRuleLabel,
  getCustomerCashbackStats,
  queryCashbackOrders,
} from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';

export default function AccountCashbackPage() {
  const { state, currentUser, currency } = useApp();
  const [estimatorSubtotal, setEstimatorSubtotal] = useState('1000');
  const [estimatorItems, setEstimatorItems] = useState('4');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'credited' | 'pending' | 'reversed'>(
    'all'
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const userId = currentUser?.id ?? null;
  const userEmail = currentUser?.email;

  const cashbackStats = useMemo(() => {
    if (!userId) return null;
    return getCustomerCashbackStats({
      orders: state.orders,
      userId,
      userEmail,
      settings: state.settings,
    });
  }, [state.orders, userId, userEmail, state.settings]);

  const rewardsResult = useMemo(() => {
    if (!cashbackStats) {
      return queryCashbackOrders([], { search, status: statusFilter, page, pageSize });
    }
    return queryCashbackOrders(cashbackStats.cashbackOrders, {
      search,
      status: statusFilter,
      page,
      pageSize,
    });
  }, [cashbackStats, search, statusFilter, page, pageSize]);

  if (!currentUser || !cashbackStats) return null;

  const sampleSubtotal = Math.max(0, Number(estimatorSubtotal) || 0);
  const sampleItemCount = Math.max(1, Math.floor(Number(estimatorItems) || 1));
  const nextOrderEval = calculateOrderCashback({
    subtotal: sampleSubtotal,
    itemCount: sampleItemCount,
    priorQualifyingOrderCount: cashbackStats.qualifyingOrderCount,
    settings: state.settings,
  });
  const repeatOrderEval = calculateOrderCashback({
    subtotal: sampleSubtotal,
    itemCount: sampleItemCount,
    priorQualifyingOrderCount: Math.max(1, cashbackStats.qualifyingOrderCount),
    settings: state.settings,
  });

  const ruleLabel = formatCashbackRuleLabel(state.settings, currency);
  const hasFilters = search.trim() !== '' || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">Cashback Program</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Earn automatic loyalty cashback directly into your wallet starting from your 2nd order.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap transition-colors"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Shop with Wallet
          </Link>
          <Link
            href="/account/cashback-payouts"
            className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Cashback Payouts
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Cashback Credited</p>
          <p
            data-testid="cashback-program-credited"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800"
          >
            {formatMoney(cashbackStats.creditedTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Available in wallet balance</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Cashback</p>
          <p
            data-testid="cashback-program-pending"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-amber-700"
          >
            {formatMoney(cashbackStats.pendingTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Awaiting order payment confirmation</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Cashback Orders</p>
          <p
            data-testid="cashback-program-orders"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900"
          >
            {cashbackStats.rewardedOrderCount} / {cashbackStats.qualifyingOrderCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Rewarded out of qualifying orders</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Active Rule</p>
          <p
            data-testid="cashback-program-rule"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900"
          >
            {ruleLabel}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {!state.settings.cashbackEnabled
              ? 'Program currently paused'
              : cashbackStats.isUnlocked
                ? `Unlocked · Order #${cashbackStats.nextOrderNumber} ready`
                : 'Unlocks on your 2nd order'}
          </p>
        </div>
      </div>

      {/* Program Status + Interactive Estimator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-teal-800 shrink-0" />
                <h2 className="text-base font-semibold text-slate-900">Your Cashback Eligibility</h2>
              </div>
              <span
                data-testid="cashback-eligibility-status"
                className={`inline-flex items-center gap-1 text-xs font-medium ${
                  !state.settings.cashbackEnabled
                    ? 'text-slate-500'
                    : cashbackStats.isUnlocked
                      ? 'text-teal-800'
                      : 'text-amber-700'
                }`}
              >
                {cashbackStats.isUnlocked ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Unlocked
                  </>
                ) : (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    {state.settings.cashbackEnabled ? '1st Order Needed' : 'Paused'}
                  </>
                )}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-600">
              {!state.settings.cashbackEnabled
                ? 'The loyalty cashback program is currently paused by the store administrator.'
                : cashbackStats.isUnlocked
                  ? `You have ${cashbackStats.qualifyingOrderCount} qualifying ${
                      cashbackStats.qualifyingOrderCount === 1 ? 'order' : 'orders'
                    }. Your next order (Order #${cashbackStats.nextOrderNumber}) automatically earns ${ruleLabel} into your wallet.`
                  : 'Your first order qualifies your account for the program (0.00 MAD on Order #1). Starting from your 2nd order, every qualifying purchase earns automatic wallet cashback.'}
            </p>

            <ol className="mt-5 space-y-3 text-xs text-slate-600">
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-semibold text-teal-800 shrink-0">01</span>
                <span>
                  <strong className="text-slate-900">First purchase qualifies your account.</strong>{' '}
                  Order #1 earns 0.00 MAD and unlocks repeat-buyer rewards.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-semibold text-teal-800 shrink-0">02</span>
                <span>
                  <strong className="text-slate-900">Earn {ruleLabel} from Order #2 onward.</strong>{' '}
                  Cashback is calculated automatically at checkout and credited to your wallet.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-mono font-semibold text-teal-800 shrink-0">03</span>
                <span>
                  <strong className="text-slate-900">Spend at checkout or withdraw.</strong> Use your
                  wallet balance to pay for future orders or request a withdrawal in Cashback
                  Payouts.
                </span>
              </li>
            </ol>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Wallet className="w-4 h-4 text-teal-800 shrink-0" />
              <span>
                Wallet Balance:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatMoney(currentUser.walletBalance, currency)}
                </strong>
              </span>
            </div>
            <Link
              href="/account/cashback-payouts"
              className="text-xs font-medium text-teal-800 hover:underline"
            >
              Request Cashback Payout &rarr;
            </Link>
          </div>
        </section>

        {/* Interactive Estimator */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Cashback Reward Estimator</h2>
            <p className="mt-1 text-xs text-slate-500">
              Cashback is calculated per product item. Enter item count and subtotal to preview
              your wallet reward.
            </p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cashback-estimator-items"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Number of Product Items
                </label>
                <input
                  id="cashback-estimator-items"
                  type="number"
                  min="1"
                  step="1"
                  value={estimatorItems}
                  onChange={(e) => setEstimatorItems(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label
                  htmlFor="cashback-estimator-subtotal"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Estimated Subtotal (MAD)
                </label>
                <input
                  id="cashback-estimator-subtotal"
                  data-testid="cashback-estimator-input"
                  type="number"
                  min="0"
                  step="50"
                  value={estimatorSubtotal}
                  onChange={(e) => setEstimatorSubtotal(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
                <p className="text-xs text-slate-500">
                  Your Next Order (Order #{cashbackStats.nextOrderNumber})
                </p>
                <p
                  data-testid="cashback-estimator-next"
                  className={`mt-1.5 font-mono tabular-nums text-xl font-semibold ${
                    nextOrderEval.eligible ? 'text-teal-800' : 'text-slate-500'
                  }`}
                >
                  {nextOrderEval.eligible ? '+' : ''}
                  {formatMoney(nextOrderEval.cashbackAmount, currency)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {nextOrderEval.reason === 'first_order'
                    ? '1st order unlocks cashback for Order #2'
                    : nextOrderEval.reason === 'disabled'
                      ? 'Program paused'
                      : `Based on ${ruleLabel} × ${sampleItemCount} items`}
                </p>
              </div>

              <div className="border border-teal-200 rounded-lg p-3.5 bg-teal-50/30">
                <p className="text-xs text-slate-600">
                  Repeat Order ({sampleItemCount} items)
                </p>
                <p
                  data-testid="cashback-estimator-repeat"
                  className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800"
                >
                  +{formatMoney(repeatOrderEval.cashbackAmount, currency)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  {state.settings.cashbackEnabled
                    ? state.settings.cashbackType === 'fixed'
                      ? `${formatMoney(state.settings.cashbackValue, currency)} × ${sampleItemCount} items`
                      : `${state.settings.cashbackValue}% per item across ${sampleItemCount} items`
                    : 'Program paused'}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Cashback applies per product item on net subtotal after promo discounts.
            </span>
            <Link
              href="/shop"
              className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap"
            >
              Browse Catalog
            </Link>
          </div>
        </section>
      </div>

      {/* Cashback Rewards History Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Cashback Rewards History ({cashbackStats.cashbackOrders.length})
          </h2>
          <span className="text-xs text-slate-500">
            {state.settings.cashbackEnabled
              ? `Current rule: ${ruleLabel} from 2nd order`
              : 'Program disabled'}
          </span>
        </div>

        {cashbackStats.cashbackOrders.length > 0 && (
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search order #..."
                aria-label="Search cashback orders"
                data-testid="cashback-history-search"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'credited' | 'pending' | 'reversed');
                setPage(1);
              }}
              aria-label="Filter cashback rewards by status"
              data-testid="cashback-history-status-filter"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="credited">Credited</option>
              <option value="pending">Pending</option>
              <option value="reversed">Reversed</option>
            </select>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        )}

        {cashbackStats.cashbackOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {cashbackStats.isUnlocked
              ? `Cashback is unlocked on your account — place your next order to earn ${ruleLabel} into your wallet.`
              : 'No cashback rewards yet. Complete your 1st purchase to unlock cashback on Order #2 and beyond.'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-5 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Order Subtotal</th>
                    <th className="py-3 px-4 font-medium">Rule Applied</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Cashback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rewardsResult.items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-slate-500">
                        No cashback rewards match your filters.
                      </td>
                    </tr>
                  ) : (
                    rewardsResult.items.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3 px-5 font-mono text-xs text-slate-900 whitespace-nowrap">
                          {ord.number}{' '}
                          <span className="text-slate-400">
                            (Order #{ord.customerOrderSequence ?? 2})
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {ord.createdAt.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                          {formatMoney(Math.max(0, ord.subtotal - ord.discount), currency)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {ord.cashbackType === 'fixed'
                            ? `${formatMoney(ord.cashbackRateOrAmount ?? 0, currency)} fixed`
                            : `${ord.cashbackRateOrAmount ?? state.settings.cashbackValue}%`}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize whitespace-nowrap">
                          <span
                            className={
                              ord.cashbackStatus === 'reversed'
                                ? 'text-slate-400'
                                : ord.cashbackStatus === 'pending'
                                  ? 'text-amber-700 font-medium'
                                  : 'text-teal-800 font-medium'
                            }
                          >
                            {ord.cashbackStatus ?? 'credited'}
                          </span>
                        </td>
                        <td
                          className={`py-3 px-5 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                            ord.cashbackStatus === 'reversed'
                              ? 'text-slate-400 line-through'
                              : 'text-teal-800'
                          }`}
                        >
                          {ord.cashbackStatus === 'reversed' ? '' : '+'}
                          {formatMoney(ord.cashbackAmount ?? 0, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              meta={rewardsResult}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              testId="cashback-history-pagination"
            />
          </>
        )}
      </section>
    </div>
  );
}
