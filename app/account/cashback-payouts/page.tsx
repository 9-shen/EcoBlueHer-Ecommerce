'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Search } from 'lucide-react';
import { PayoutPreferenceCard } from '@/components/account/PayoutPreferenceCard';
import { ShopWithWalletBanner } from '@/components/account/ShopWithWalletBanner';
import { TablePagination } from '@/components/ui/TablePagination';
import { queryAccountPayouts } from '@/lib/account-table-query';
import {
  calculateCashbackPayoutSummary,
  formatCashbackRuleLabel,
  getCustomerCashbackStats,
  queryCashbackOrders,
} from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import {
  calculateCustomerPayoutBalances,
  getProgramMinPayout,
} from '@/lib/payout-balances';
import {
  formatPayoutMethodLabel,
  formatPayoutPreferenceSummary,
  formatPayoutStatusLabel,
  getPayoutStatusTone,
} from '@/lib/payout-preferences';
import { useApp } from '@/lib/store';
import type { PayoutMethod, PayoutPreference } from '@/lib/types';

export default function AccountCashbackPayoutsPage() {
  const { state, currentUser, cart, currency, requestPayout } = useApp();
  const initialPref = formatPayoutPreferenceSummary(currentUser?.payoutPreference);
  const [amount, setAmount] = useState(
    String(getProgramMinPayout('cashback', state.settings))
  );
  const [method, setMethod] = useState<PayoutMethod>(initialPref.prefillMethod);
  const [accountDetails, setAccountDetails] = useState(initialPref.prefillDetails);
  const [error, setError] = useState('');

  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutStatus, setPayoutStatus] = useState('all');
  const [payoutMethodFilter, setPayoutMethodFilter] = useState('all');
  const [payoutPage, setPayoutPage] = useState(1);
  const [payoutPageSize, setPayoutPageSize] = useState(5);

  const [rewardSearch, setRewardSearch] = useState('');
  const [rewardStatus, setRewardStatus] = useState<'all' | 'credited' | 'pending' | 'reversed'>(
    'all'
  );
  const [rewardPage, setRewardPage] = useState(1);
  const [rewardPageSize, setRewardPageSize] = useState(5);

  const userId = currentUser?.id ?? null;
  const userEmail = currentUser?.email;

  const summary = useMemo(
    () =>
      calculateCashbackPayoutSummary({
        orders: state.orders,
        payoutRequests: state.payoutRequests,
        userId,
        userEmail,
      }),
    [state.orders, state.payoutRequests, userId, userEmail]
  );

  const cashbackStats = useMemo(() => {
    if (!userId) return null;
    return getCustomerCashbackStats({
      orders: state.orders,
      userId,
      userEmail,
      settings: state.settings,
    });
  }, [state.orders, userId, userEmail, state.settings]);

  const myCashbackPayouts = useMemo(
    () =>
      userId
        ? state.payoutRequests.filter(
            (p) => p.userId === userId && p.source === 'cashback'
          )
        : [],
    [state.payoutRequests, userId]
  );

  const payoutsResult = useMemo(
    () =>
      queryAccountPayouts(myCashbackPayouts, {
        search: payoutSearch,
        status: payoutStatus,
        method: payoutMethodFilter,
        page: payoutPage,
        pageSize: payoutPageSize,
      }),
    [myCashbackPayouts, payoutSearch, payoutStatus, payoutMethodFilter, payoutPage, payoutPageSize]
  );

  const rewardsResult = useMemo(
    () =>
      queryCashbackOrders(cashbackStats?.cashbackOrders ?? [], {
        search: rewardSearch,
        status: rewardStatus,
        page: rewardPage,
        pageSize: rewardPageSize,
      }),
    [cashbackStats, rewardSearch, rewardStatus, rewardPage, rewardPageSize]
  );

  const payoutBalances = useMemo(() => {
    if (!currentUser) return null;
    return calculateCustomerPayoutBalances({
      user: currentUser,
      orders: state.orders,
      commissions: state.commissions,
      payoutRequests: state.payoutRequests,
      settings: state.settings,
    });
  }, [currentUser, state.orders, state.commissions, state.payoutRequests, state.settings]);

  if (!currentUser || !cashbackStats || !payoutBalances) return null;

  const program = payoutBalances.cashback;
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const hasPayoutFilters =
    payoutSearch.trim() !== '' || payoutStatus !== 'all' || payoutMethodFilter !== 'all';
  const hasRewardFilters = rewardSearch.trim() !== '' || rewardStatus !== 'all';

  const handlePreferenceSaved = (savedPref: PayoutPreference) => {
    const nextSummary = formatPayoutPreferenceSummary(savedPref);
    setMethod(nextSummary.prefillMethod);
    setAccountDetails(nextSummary.prefillDetails);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = requestPayout({
      amount: Number(amount),
      method,
      accountDetails,
      source: 'cashback',
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not submit cashback payout request.');
      return;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">Cashback Payouts</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track your repeat-order loyalty cashback rewards and withdraw funds from your wallet.
          </p>
        </div>
        <Link
          href="/account/cashback"
          className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-700 rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          View Cashback Program
        </Link>
      </div>

      {/* Cashback KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Cashback Earned</p>
          <p
            data-testid="cashback-payout-total-earned"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900"
          >
            {formatMoney(summary.totalEarned, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Cashback</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
            {formatMoney(summary.pendingCashback, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">In Review / Approved</p>
          <p
            data-testid="cashback-payout-in-review"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800"
          >
            {formatMoney(summary.outstandingLiability, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Paid Cashback Payouts</p>
          <p
            data-testid="cashback-payout-paid"
            className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900"
          >
            {formatMoney(summary.paidPayouts, currency)}
          </p>
        </div>
      </div>

      {/* Preferred Payout Method */}
      <PayoutPreferenceCard
        userId={currentUser.id}
        userName={currentUser.name}
        preference={currentUser.payoutPreference}
        onSaved={handlePreferenceSaved}
      />

      {/* Request Form + History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <p className="text-xs text-slate-500">Available Cashback Balance</p>
          <p
            data-testid="cashback-payout-wallet-balance"
            className="mt-1 font-mono tabular-nums text-3xl font-semibold text-slate-900 whitespace-nowrap"
          >
            {formatMoney(program.availableToWithdraw, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Min Cashback payout: {formatMoney(program.minPayout, currency)} · Active rule:{' '}
            {formatCashbackRuleLabel(state.settings, currency)} · Withdrawn independently
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="cb-payout-amount"
                  className="block text-xs font-medium text-slate-700"
                >
                  Cashback Payout Amount (MAD)
                </label>
                {program.availableToWithdraw > 0 && (
                  <button
                    type="button"
                    data-testid="cashback-payout-max-btn"
                    onClick={() => {
                      setAmount(String(program.availableToWithdraw));
                      setError('');
                    }}
                    className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                  >
                    Max ({formatMoney(program.availableToWithdraw, currency)})
                  </button>
                )}
              </div>
              <input
                id="cb-payout-amount"
                data-testid="cashback-payout-amount-input"
                type="number"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label
                htmlFor="cb-payout-method"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Payout Method
              </label>
              <select
                id="cb-payout-method"
                value={method}
                onChange={(e) => setMethod(e.target.value as PayoutMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white"
              >
                <option value="paypal">PayPal (PayPal Email)</option>
                <option value="wire_transfer">Wire Transfer (Bank IBAN / RIB)</option>
                <option value="custom">Custom Method (Wise, Payoneer, CashPlus...)</option>
                <option value="wallet_credit">Store Credit Voucher</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="cb-payout-dest"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                {method === 'paypal'
                  ? 'PayPal Email'
                  : method === 'wire_transfer'
                    ? 'Bank Name & IBAN / RIB Details'
                    : method === 'custom'
                      ? 'Custom Payout Method & Account Details'
                      : 'Account / Destination Details'}
              </label>
              <input
                id="cb-payout-dest"
                data-testid="cashback-payout-dest-input"
                type={method === 'paypal' ? 'email' : 'text'}
                required
                value={accountDetails}
                onChange={(e) => setAccountDetails(e.target.value)}
                placeholder={
                  method === 'paypal'
                    ? 'name@example.com'
                    : method === 'wire_transfer'
                      ? 'CIH Bank · RIB / IBAN'
                      : method === 'custom'
                        ? 'Wise · name@example.com (EUR/MAD)'
                        : 'ecoblueher Store Wallet'
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              data-testid="cashback-payout-submit-btn"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Request Cashback Payout
            </button>
          </form>

          <ShopWithWalletBanner
            balances={payoutBalances}
            currency={currency}
            cartItemCount={cartItemCount}
            compact
          />
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Cashback Payout History ({myCashbackPayouts.length})
            </h2>
          </div>

          {myCashbackPayouts.length > 0 && (
            <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={payoutSearch}
                  onChange={(e) => {
                    setPayoutSearch(e.target.value);
                    setPayoutPage(1);
                  }}
                  placeholder="Search account or ID..."
                  aria-label="Search cashback payouts"
                  data-testid="cashback-payout-history-search"
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                />
              </div>
              <select
                value={payoutStatus}
                onChange={(e) => {
                  setPayoutStatus(e.target.value);
                  setPayoutPage(1);
                }}
                aria-label="Filter cashback payouts by status"
                data-testid="cashback-payout-history-status-filter"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="paid">Paid</option>
                <option value="declined">Declined</option>
              </select>
              <select
                value={payoutMethodFilter}
                onChange={(e) => {
                  setPayoutMethodFilter(e.target.value);
                  setPayoutPage(1);
                }}
                aria-label="Filter cashback payouts by method"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
              >
                <option value="all">All Methods</option>
                <option value="paypal">PayPal</option>
                <option value="wire_transfer">Wire Transfer</option>
                <option value="custom">Custom</option>
                <option value="wallet_credit">Store Credit</option>
              </select>
              {hasPayoutFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setPayoutSearch('');
                    setPayoutStatus('all');
                    setPayoutMethodFilter('all');
                    setPayoutPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-md cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          )}

          {myCashbackPayouts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No cashback payout requests submitted yet.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-5 font-medium">Date</th>
                      <th className="py-3 px-4 font-medium">Method</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payoutsResult.items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                          No cashback payout requests match your filters.
                        </td>
                      </tr>
                    ) : (
                      payoutsResult.items.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {p.createdAt.slice(0, 10)}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">
                            <span>{formatPayoutMethodLabel(p.method)}</span>
                            <span className="block text-slate-400 font-mono">
                              {p.accountDetails}
                            </span>
                          </td>
                          <td
                            className={`py-3 px-4 text-xs font-medium ${getPayoutStatusTone(p.status)}`}
                          >
                            {formatPayoutStatusLabel(p.status)}
                          </td>
                          <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-slate-900 whitespace-nowrap">
                            {formatMoney(p.amount, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                meta={payoutsResult}
                onPageChange={setPayoutPage}
                onPageSizeChange={(size) => {
                  setPayoutPageSize(size);
                  setPayoutPage(1);
                }}
                testId="cashback-payout-history-pagination"
              />
            </>
          )}
        </div>
      </div>

      {/* Cashback Reward Entries */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Cashback Reward Entries ({cashbackStats.cashbackOrders.length})
          </h2>
        </div>

        {cashbackStats.cashbackOrders.length > 0 && (
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={rewardSearch}
                onChange={(e) => {
                  setRewardSearch(e.target.value);
                  setRewardPage(1);
                }}
                placeholder="Search order #..."
                aria-label="Search cashback reward entries"
                data-testid="cashback-rewards-search"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
            </div>
            <select
              value={rewardStatus}
              onChange={(e) => {
                setRewardStatus(e.target.value as 'all' | 'credited' | 'pending' | 'reversed');
                setRewardPage(1);
              }}
              aria-label="Filter cashback reward entries by status"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="credited">Credited</option>
              <option value="pending">Pending</option>
              <option value="reversed">Reversed</option>
            </select>
            {hasRewardFilters && (
              <button
                type="button"
                onClick={() => {
                  setRewardSearch('');
                  setRewardStatus('all');
                  setRewardPage(1);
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
            No cashback reward entries yet. Place your 2nd qualifying order to earn cashback into
            your wallet.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-5 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Rule Applied</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Cashback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rewardsResult.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        No cashback reward entries match your filters.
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
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {ord.cashbackType === 'fixed'
                            ? `${formatMoney(ord.cashbackRateOrAmount ?? 0, currency)} fixed`
                            : `${ord.cashbackRateOrAmount ?? state.settings.cashbackValue}%`}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-slate-700 whitespace-nowrap">
                          {ord.cashbackStatus ?? 'credited'}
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
              onPageChange={setRewardPage}
              onPageSizeChange={(size) => {
                setRewardPageSize(size);
                setRewardPage(1);
              }}
              testId="cashback-rewards-pagination"
            />
          </>
        )}
      </section>
    </div>
  );
}
