'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Search } from 'lucide-react';
import { PayoutPreferenceCard } from '@/components/account/PayoutPreferenceCard';
import { ShopWithWalletBanner } from '@/components/account/ShopWithWalletBanner';
import { TablePagination } from '@/components/ui/TablePagination';
import { queryAccountCommissions, queryAccountPayouts } from '@/lib/account-table-query';
import { calculateProgramPayoutSummary, formatMoney, roundMoney } from '@/lib/commission-engine';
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

export default function AccountMlmPayoutsPage() {
  const { state, currentUser, cart, currency, requestPayout } = useApp();
  const initialPref = formatPayoutPreferenceSummary(currentUser?.payoutPreference);
  const [amount, setAmount] = useState(
    String(getProgramMinPayout('mlm', state.settings))
  );
  const [method, setMethod] = useState<PayoutMethod>(initialPref.prefillMethod);
  const [accountDetails, setAccountDetails] = useState(initialPref.prefillDetails);
  const [error, setError] = useState('');

  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutStatus, setPayoutStatus] = useState('all');
  const [payoutMethodFilter, setPayoutMethodFilter] = useState('all');
  const [payoutPage, setPayoutPage] = useState(1);
  const [payoutPageSize, setPayoutPageSize] = useState(5);

  const [commSearch, setCommSearch] = useState('');
  const [commTier, setCommTier] = useState('all');
  const [commStatus, setCommStatus] = useState('all');
  const [commPage, setCommPage] = useState(1);
  const [commPageSize, setCommPageSize] = useState(5);

  const userId = currentUser?.id ?? null;

  const summary = useMemo(
    () =>
      calculateProgramPayoutSummary({
        source: 'mlm',
        commissions: state.commissions,
        payoutRequests: state.payoutRequests,
        userId,
      }),
    [state.commissions, state.payoutRequests, userId]
  );

  const tierBreakdown = useMemo(() => {
    if (!userId) return [];
    return [...state.mlmLevels]
      .sort((a, b) => a.level - b.level)
      .map((tier) => {
        const entries = state.commissions.filter(
          (c) =>
            c.beneficiaryId === userId &&
            c.source === 'mlm' &&
            c.level === tier.level &&
            c.status !== 'reversed'
        );
        return {
          level: tier.level,
          rateLabel: tier.type === 'percentage' ? `${tier.value}%` : `${tier.value} MAD`,
          count: entries.length,
          total: roundMoney(entries.reduce((s, c) => s + c.amount, 0)),
        };
      });
  }, [state.mlmLevels, state.commissions, userId]);

  const myMlmPayouts = useMemo(
    () =>
      userId
        ? state.payoutRequests.filter((p) => p.userId === userId && p.source === 'mlm')
        : [],
    [state.payoutRequests, userId]
  );

  const myMlmCommissions = useMemo(
    () =>
      userId
        ? state.commissions.filter((c) => c.beneficiaryId === userId && c.source === 'mlm')
        : [],
    [state.commissions, userId]
  );

  const payoutsResult = useMemo(
    () =>
      queryAccountPayouts(myMlmPayouts, {
        search: payoutSearch,
        status: payoutStatus,
        method: payoutMethodFilter,
        page: payoutPage,
        pageSize: payoutPageSize,
      }),
    [myMlmPayouts, payoutSearch, payoutStatus, payoutMethodFilter, payoutPage, payoutPageSize]
  );

  const commissionsResult = useMemo(
    () =>
      queryAccountCommissions(myMlmCommissions, {
        search: commSearch,
        level: commTier,
        status: commStatus,
        page: commPage,
        pageSize: commPageSize,
      }),
    [myMlmCommissions, commSearch, commTier, commStatus, commPage, commPageSize]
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

  if (!currentUser || !payoutBalances) return null;

  const program = payoutBalances.mlm;
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const hasPayoutFilters =
    payoutSearch.trim() !== '' || payoutStatus !== 'all' || payoutMethodFilter !== 'all';
  const hasCommFilters =
    commSearch.trim() !== '' || commTier !== 'all' || commStatus !== 'all';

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
      source: 'mlm',
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not submit Referral payout request.');
      return;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">
            Referral Payouts
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Review tiered downline product-purchase commissions and withdraw your Referral
            earnings.
          </p>
        </div>
        <Link
          href="/account/network"
          className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-700 rounded-md whitespace-nowrap self-start sm:self-auto"
        >
          View Referral Program
        </Link>
      </div>

      {/* Referral KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Referral Earned</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
            {formatMoney(summary.totalEarned, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Pending Hold</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
            {formatMoney(summary.pendingHold, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">In Review / Approved</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800">
            {formatMoney(summary.outstandingLiability, currency)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Paid Referral Payouts</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
            {formatMoney(summary.paidPayouts, currency)}
          </p>
        </div>
      </div>

      {/* Tier Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {tierBreakdown.map((tier) => (
          <div
            key={tier.level}
            className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs font-medium text-slate-900">Tier {tier.level} Earnings</p>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                {tier.rateLabel} · {tier.count} {tier.count === 1 ? 'order' : 'orders'}
              </p>
            </div>
            <p className="font-mono tabular-nums text-base font-semibold text-teal-800 whitespace-nowrap">
              {formatMoney(tier.total, currency)}
            </p>
          </div>
        ))}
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
          <p className="text-xs text-slate-500">Available Referral Balance</p>
          <p
            data-testid="referral-payout-available-balance"
            className="mt-1 font-mono tabular-nums text-3xl font-semibold text-slate-900 whitespace-nowrap"
          >
            {formatMoney(program.availableToWithdraw, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Min Referral payout: {formatMoney(program.minPayout, currency)} · Settled by Finance
            Ops · Withdrawn independently
          </p>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="mlm-payout-amount" className="block text-xs font-medium text-slate-700">
                  Referral Payout Amount (MAD)
                </label>
                {program.availableToWithdraw > 0 && (
                  <button
                    type="button"
                    data-testid="referral-payout-max-btn"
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
                id="mlm-payout-amount"
                type="number"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label htmlFor="mlm-payout-method" className="block text-xs font-medium text-slate-700 mb-1">
                Payout Method
              </label>
              <select
                id="mlm-payout-method"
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
              <label htmlFor="mlm-payout-dest" className="block text-xs font-medium text-slate-700 mb-1">
                {method === 'paypal'
                  ? 'PayPal Email'
                  : method === 'wire_transfer'
                    ? 'Bank Name & IBAN / RIB Details'
                    : method === 'custom'
                      ? 'Custom Payout Method & Account Details'
                      : 'Account / Destination Details'}
              </label>
              <input
                id="mlm-payout-dest"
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
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Request Referral Payout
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
              Referral Payout History ({myMlmPayouts.length})
            </h2>
          </div>

          {myMlmPayouts.length > 0 && (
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
                  aria-label="Search referral payouts"
                  data-testid="referral-payout-history-search"
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                />
              </div>
              <select
                value={payoutStatus}
                onChange={(e) => {
                  setPayoutStatus(e.target.value);
                  setPayoutPage(1);
                }}
                aria-label="Filter referral payouts by status"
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
                aria-label="Filter referral payouts by method"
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

          {myMlmPayouts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No Referral payout requests submitted yet.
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
                          No Referral payout requests match your filters.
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
                            <span className="block text-slate-400 font-mono">{p.accountDetails}</span>
                          </td>
                          <td className={`py-3 px-4 text-xs font-medium ${getPayoutStatusTone(p.status)}`}>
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
                testId="referral-payout-history-pagination"
              />
            </>
          )}
        </div>
      </div>

      {/* Referral Commission Entries */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Referral Commission Entries ({myMlmCommissions.length})
          </h2>
        </div>

        {myMlmCommissions.length > 0 && (
          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={commSearch}
                onChange={(e) => {
                  setCommSearch(e.target.value);
                  setCommPage(1);
                }}
                placeholder="Search order #..."
                aria-label="Search referral commissions"
                data-testid="referral-commissions-search"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
            </div>
            <select
              value={commTier}
              onChange={(e) => {
                setCommTier(e.target.value);
                setCommPage(1);
              }}
              aria-label="Filter referral commissions by tier"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              <option value="all">All Tiers</option>
              <option value="1">Tier 1</option>
              <option value="2">Tier 2</option>
              <option value="3+">Tier 3+</option>
            </select>
            <select
              value={commStatus}
              onChange={(e) => {
                setCommStatus(e.target.value);
                setCommPage(1);
              }}
              aria-label="Filter referral commissions by status"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="paid">Paid</option>
              <option value="reversed">Reversed</option>
            </select>
            {hasCommFilters && (
              <button
                type="button"
                onClick={() => {
                  setCommSearch('');
                  setCommTier('all');
                  setCommStatus('all');
                  setCommPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>
        )}

        {myMlmCommissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No Referral downline commissions earned yet. Invite members via your sponsor link to
            earn on qualifying downline product purchases.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-5 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Tier</th>
                    <th className="py-3 px-4 font-medium">Rate</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Commission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {commissionsResult.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        No Referral commission entries match your filters.
                      </td>
                    </tr>
                  ) : (
                    commissionsResult.items.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-5 font-mono text-xs text-slate-900">{c.orderNumber}</td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-700">
                          Tier {c.level ?? 1}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600">
                          {c.type === 'percentage' ? `${c.rateOrAmount}%` : `${c.rateOrAmount} MAD`}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-slate-700">{c.status}</td>
                        <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-teal-800">
                          {formatMoney(c.amount, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              meta={commissionsResult}
              onPageChange={setCommPage}
              onPageSizeChange={(size) => {
                setCommPageSize(size);
                setCommPage(1);
              }}
              testId="referral-commissions-pagination"
            />
          </>
        )}
      </section>
    </div>
  );
}
