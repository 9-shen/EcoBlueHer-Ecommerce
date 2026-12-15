'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { RotateCcw, Search } from 'lucide-react';
import { EarningsProgramStatsGrid } from '@/components/account/EarningsProgramStatsGrid';
import { PayoutPreferenceCard } from '@/components/account/PayoutPreferenceCard';
import { ShopWithWalletBanner } from '@/components/account/ShopWithWalletBanner';
import { TablePagination } from '@/components/ui/TablePagination';
import {
  queryAccountCommissions,
  queryAccountPayouts,
  queryAccountWalletTransactions,
} from '@/lib/account-table-query';
import { formatCashbackRuleLabel } from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import { getCustomerEarningsStats } from '@/lib/customer-earnings-stats';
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
import { formatPayoutSourceLabel } from '@/lib/wallet-payment';
import { useApp } from '@/lib/store';
import type { PayoutMethod, PayoutPreference, PayoutSource } from '@/lib/types';

export default function AccountEarningsPage() {
  const { state, currentUser, cart, currency, requestPayout } = useApp();
  const initialPref = formatPayoutPreferenceSummary(currentUser?.payoutPreference);
  const [source, setSource] = useState<PayoutSource>('affiliate');
  const [amount, setAmount] = useState(
    String(getProgramMinPayout('affiliate', state.settings))
  );
  const [method, setMethod] = useState<PayoutMethod>(initialPref.prefillMethod);
  const [accountDetails, setAccountDetails] = useState(initialPref.prefillDetails);
  const [error, setError] = useState('');

  const [payoutSearch, setPayoutSearch] = useState('');
  const [payoutSourceFilter, setPayoutSourceFilter] = useState<
    'all' | 'affiliate' | 'mlm' | 'cashback'
  >('all');
  const [payoutStatus, setPayoutStatus] = useState('all');
  const [payoutPage, setPayoutPage] = useState(1);
  const [payoutPageSize, setPayoutPageSize] = useState(5);

  const [commSearch, setCommSearch] = useState('');
  const [commSourceFilter, setCommSourceFilter] = useState<'all' | 'affiliate' | 'mlm'>('all');
  const [commStatus, setCommStatus] = useState('all');
  const [commPage, setCommPage] = useState(1);
  const [commPageSize, setCommPageSize] = useState(5);

  const [walletSearch, setWalletSearch] = useState('');
  const [walletType, setWalletType] = useState('all');
  const [walletPage, setWalletPage] = useState(1);
  const [walletPageSize, setWalletPageSize] = useState(5);

  const userId = currentUser?.id ?? null;

  const myCommissions = useMemo(
    () => (userId ? state.commissions.filter((c) => c.beneficiaryId === userId) : []),
    [state.commissions, userId]
  );
  const myTxs = useMemo(
    () => (userId ? state.walletTransactions.filter((t) => t.userId === userId) : []),
    [state.walletTransactions, userId]
  );
  const myPayouts = useMemo(
    () => (userId ? state.payoutRequests.filter((p) => p.userId === userId) : []),
    [state.payoutRequests, userId]
  );

  const payoutsResult = useMemo(
    () =>
      queryAccountPayouts(myPayouts, {
        search: payoutSearch,
        source: payoutSourceFilter,
        status: payoutStatus,
        page: payoutPage,
        pageSize: payoutPageSize,
      }),
    [myPayouts, payoutSearch, payoutSourceFilter, payoutStatus, payoutPage, payoutPageSize]
  );

  const commissionsResult = useMemo(
    () =>
      queryAccountCommissions(myCommissions, {
        search: commSearch,
        source: commSourceFilter,
        status: commStatus,
        page: commPage,
        pageSize: commPageSize,
      }),
    [myCommissions, commSearch, commSourceFilter, commStatus, commPage, commPageSize]
  );

  const walletResult = useMemo(
    () =>
      queryAccountWalletTransactions(myTxs, {
        search: walletSearch,
        txType: walletType,
        page: walletPage,
        pageSize: walletPageSize,
      }),
    [myTxs, walletSearch, walletType, walletPage, walletPageSize]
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

  const earningsStats = getCustomerEarningsStats({
    user: currentUser,
    users: state.users,
    orders: state.orders,
    commissions: state.commissions,
    payoutRequests: state.payoutRequests,
    affiliateLinks: state.affiliateLinks,
    mlmLevels: state.mlmLevels,
    settings: state.settings,
  });
  const cashbackStats = earningsStats.cashback;
  const selectedProgram = payoutBalances.bySource[source];
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const hasPayoutFilters =
    payoutSearch.trim() !== '' || payoutSourceFilter !== 'all' || payoutStatus !== 'all';
  const hasCommFilters =
    commSearch.trim() !== '' || commSourceFilter !== 'all' || commStatus !== 'all';
  const hasWalletFilters = walletSearch.trim() !== '' || walletType !== 'all';

  const handleSelectProgram = (nextSource: PayoutSource, scrollToForm = false) => {
    setSource(nextSource);
    setError('');
    const nextProgram = payoutBalances.bySource[nextSource];
    setAmount(String(nextProgram.minPayout));
    if (scrollToForm && typeof document !== 'undefined') {
      document
        .getElementById('payout-request-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handlePreferenceSaved = (savedPref: PayoutPreference) => {
    const nextSummary = formatPayoutPreferenceSummary(savedPref);
    setMethod(nextSummary.prefillMethod);
    setAccountDetails(nextSummary.prefillDetails);
  };

  const handlePayoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const num = Number(amount);
    const res = requestPayout({ amount: num, method, accountDetails, source });
    if (!res.ok) {
      setError(res.error ?? 'Could not submit payout request.');
      return;
    }
  };

  const programTabs: PayoutSource[] = ['affiliate', 'mlm', 'cashback'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">Earnings &amp; Wallet</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Affiliate, Referral, and Cashback balances are calculated and withdrawn independently,
            or pooled together when you shop with your wallet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/account/affiliate-payouts"
            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Affiliate Payouts
          </Link>
          <Link
            href="/account/mlm-payouts"
            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Referral Payouts
          </Link>
          <Link
            href="/account/cashback-payouts"
            className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Cashback Payouts
          </Link>
        </div>
      </div>

      {/* Combined Shop with Wallet Banner */}
      <ShopWithWalletBanner
        balances={payoutBalances}
        currency={currency}
        cartItemCount={cartItemCount}
      />

      {/* Independent Program Balances: Affiliate, Referral & Cashback */}
      <EarningsProgramStatsGrid
        stats={earningsStats}
        currency={currency}
        cashbackSettings={state.settings}
        payoutBalances={payoutBalances}
        activeWithdrawSource={source}
        onSelectProgramWithdraw={(nextSource) => handleSelectProgram(nextSource, true)}
      />

      {/* Preferred Payout Method */}
      <PayoutPreferenceCard
        userId={currentUser.id}
        userName={currentUser.name}
        preference={currentUser.payoutPreference}
        onSaved={handlePreferenceSaved}
      />

      {/* Isolated Per-Program Payout Request Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div
          id="payout-request-card"
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6"
        >
          <div
            role="tablist"
            aria-label="Select payout program"
            className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {programTabs.map((tabSource) => {
              const prog = payoutBalances.bySource[tabSource];
              const active = source === tabSource;
              return (
                <button
                  key={tabSource}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`payout-program-tab-${tabSource}`}
                  onClick={() => handleSelectProgram(tabSource)}
                  className={`px-2 py-2 rounded-md text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="block text-[11px] font-semibold truncate">{prog.shortLabel}</span>
                  <span
                    className={`block mt-0.5 font-mono tabular-nums text-[11px] truncate ${
                      active ? 'text-teal-800 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {formatMoney(prog.availableToWithdraw, currency)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                Available {selectedProgram.shortLabel} Balance
              </p>
              <p
                data-testid="earnings-program-available-balance"
                className="mt-1 font-mono tabular-nums text-3xl font-semibold text-slate-900 whitespace-nowrap"
              >
                {formatMoney(selectedProgram.availableToWithdraw, currency)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Shop Wallet (All)</p>
              <p
                data-testid="earnings-wallet-balance"
                className="mt-0.5 font-mono tabular-nums text-xs font-semibold text-teal-800 whitespace-nowrap"
              >
                {formatMoney(payoutBalances.combinedShopWallet, currency)}
              </p>
            </div>
          </div>

          <p className="mt-1 text-xs text-slate-500">
            Min {selectedProgram.shortLabel} payout:{' '}
            {formatMoney(selectedProgram.minPayout, currency)} · Calculated &amp; withdrawn
            independently
          </p>

          <form onSubmit={handlePayoutSubmit} noValidate className="mt-5 space-y-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="payout-amount" className="block text-xs font-medium text-slate-700">
                  {selectedProgram.shortLabel} Withdrawal Amount (MAD)
                </label>
                {selectedProgram.availableToWithdraw > 0 && (
                  <button
                    type="button"
                    data-testid="earnings-payout-max-btn"
                    onClick={() => {
                      setAmount(String(selectedProgram.availableToWithdraw));
                      setError('');
                    }}
                    className="text-[11px] font-semibold text-teal-800 hover:underline cursor-pointer"
                  >
                    Max ({formatMoney(selectedProgram.availableToWithdraw, currency)})
                  </button>
                )}
              </div>
              <input
                id="payout-amount"
                type="number"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md"
              />
            </div>

            <div>
              <label htmlFor="payout-method" className="block text-xs font-medium text-slate-700 mb-1">
                Payout Method
              </label>
              <select
                id="payout-method"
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
              <label htmlFor="payout-dest" className="block text-xs font-medium text-slate-700 mb-1">
                {method === 'paypal'
                  ? 'PayPal Email'
                  : method === 'wire_transfer'
                    ? 'Bank Name & IBAN / RIB Details'
                    : method === 'custom'
                      ? 'Custom Payout Method & Account Details'
                      : 'Account / Destination Details'}
              </label>
              <input
                id="payout-dest"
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
              data-testid="earnings-payout-submit-btn"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              Request {selectedProgram.shortLabel} Payout
            </button>
          </form>
        </div>

        {/* Payout Requests History */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Payout Requests ({myPayouts.length})
            </h2>
          </div>

          {myPayouts.length > 0 && (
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
                  aria-label="Search payout requests"
                  data-testid="earnings-payouts-search"
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                />
              </div>
              <select
                value={payoutSourceFilter}
                onChange={(e) => {
                  setPayoutSourceFilter(
                    e.target.value as 'all' | 'affiliate' | 'mlm' | 'cashback'
                  );
                  setPayoutPage(1);
                }}
                aria-label="Filter payout requests by program"
                data-testid="earnings-payouts-program-filter"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
              >
                <option value="all">All Programs</option>
                <option value="affiliate">Affiliate</option>
                <option value="mlm">Referral</option>
                <option value="cashback">Cashback</option>
              </select>
              <select
                value={payoutStatus}
                onChange={(e) => {
                  setPayoutStatus(e.target.value);
                  setPayoutPage(1);
                }}
                aria-label="Filter payout requests by status"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="paid">Paid</option>
                <option value="declined">Declined</option>
              </select>
              {hasPayoutFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setPayoutSearch('');
                    setPayoutSourceFilter('all');
                    setPayoutStatus('all');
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

          {myPayouts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No payout requests submitted yet.</div>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4 font-medium">Program & Date</th>
                      <th className="py-3 px-3 font-medium">Method</th>
                      <th className="py-3 px-3 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payoutsResult.items.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                          No payout requests match your filters.
                        </td>
                      </tr>
                    ) : (
                      payoutsResult.items.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                            <span>{formatPayoutSourceLabel(p.source)}</span>
                            <span className="block font-mono text-[11px] font-normal text-slate-400">
                              {p.createdAt.slice(0, 10)}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-700 max-w-[190px]">
                            <span className="block font-medium">{formatPayoutMethodLabel(p.method)}</span>
                            <span
                              title={p.accountDetails}
                              className="block text-slate-400 font-mono text-[11px] truncate"
                            >
                              {p.accountDetails}
                            </span>
                          </td>
                          <td className={`py-3 px-3 font-medium whitespace-nowrap ${getPayoutStatusTone(p.status)}`}>
                            {formatPayoutStatusLabel(p.status)}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 whitespace-nowrap">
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
                testId="earnings-payouts-pagination"
              />
            </>
          )}
        </div>
      </div>

      {/* Cashback Rewards History */}
      <section
        data-testid="earnings-cashback-history"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Cashback Rewards ({cashbackStats.cashbackOrders.length})
          </h2>
          <span className="text-xs text-slate-500">
            {state.settings.cashbackEnabled
              ? `Active rule: ${formatCashbackRuleLabel(state.settings, currency)} starting from 2nd order`
              : 'Cashback program disabled'}
          </span>
        </div>

        {cashbackStats.cashbackOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {cashbackStats.isUnlocked
              ? `Cashback is unlocked on your account — place your next order to earn ${formatCashbackRuleLabel(state.settings, currency)} into your wallet.`
              : 'No cashback rewards yet. Your 1st purchase qualifies your account, and cashback starts automatically from your 2nd order.'}
          </div>
        ) : (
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
                {cashbackStats.cashbackOrders.map((ord) => (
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
                        ord.cashbackStatus === 'reversed' ? 'text-slate-400 line-through' : 'text-teal-800'
                      }`}
                    >
                      {ord.cashbackStatus === 'reversed' ? '' : '+'}
                      {formatMoney(ord.cashbackAmount ?? 0, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Commissions Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Commission Entries ({myCommissions.length})
          </h2>
        </div>

        {myCommissions.length > 0 && (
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
                aria-label="Search commission entries"
                data-testid="earnings-commissions-search"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
            </div>
            <select
              value={commSourceFilter}
              onChange={(e) => {
                setCommSourceFilter(e.target.value as 'all' | 'affiliate' | 'mlm');
                setCommPage(1);
              }}
              aria-label="Filter commission entries by program"
              data-testid="earnings-commissions-program-filter"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              <option value="all">All Programs</option>
              <option value="affiliate">Affiliate</option>
              <option value="mlm">Referral</option>
            </select>
            <select
              value={commStatus}
              onChange={(e) => {
                setCommStatus(e.target.value);
                setCommPage(1);
              }}
              aria-label="Filter commission entries by status"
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
                  setCommSourceFilter('all');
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

        {myCommissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No commissions earned yet. Share your affiliate or sponsor link to start earning.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-5 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Program</th>
                    <th className="py-3 px-4 font-medium">Rate</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {commissionsResult.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        No commission entries match your filters.
                      </td>
                    </tr>
                  ) : (
                    commissionsResult.items.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-5 font-mono text-xs text-slate-900">{c.orderNumber}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">
                          {c.source === 'affiliate' ? 'Affiliate' : `Referral Tier ${c.level}`}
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
              testId="earnings-commissions-pagination"
            />
          </>
        )}
      </section>

      {/* Wallet Transactions */}
      {myTxs.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              Wallet Ledger ({myTxs.length})
            </h2>
          </div>

          <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={walletSearch}
                onChange={(e) => {
                  setWalletSearch(e.target.value);
                  setWalletPage(1);
                }}
                placeholder="Search description or ref..."
                aria-label="Search wallet transactions"
                data-testid="earnings-wallet-search"
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              />
            </div>
            <select
              value={walletType}
              onChange={(e) => {
                setWalletType(e.target.value);
                setWalletPage(1);
              }}
              aria-label="Filter wallet transactions by type"
              data-testid="earnings-wallet-type-filter"
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md cursor-pointer"
            >
              <option value="all">All Types</option>
              <option value="credit">Credit</option>
              <option value="debit">Debit</option>
              <option value="payout">Payout</option>
              <option value="reversal">Reversal</option>
            </select>
            {hasWalletFilters && (
              <button
                type="button"
                onClick={() => {
                  setWalletSearch('');
                  setWalletType('all');
                  setWalletPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 bg-white rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-5 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Description</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {walletResult.items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                      No wallet transactions match your filters.
                    </td>
                  </tr>
                ) : (
                  walletResult.items.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-5 font-mono text-xs text-slate-500">
                        {tx.createdAt.slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{tx.description}</td>
                      <td
                        className={`py-3 px-4 font-mono tabular-nums text-right font-medium ${
                          tx.amount >= 0 ? 'text-teal-800' : 'text-slate-700'
                        }`}
                      >
                        {tx.amount >= 0 ? '+' : ''}
                        {formatMoney(tx.amount, currency)}
                      </td>
                      <td className="py-3 px-5 font-mono tabular-nums text-right text-slate-900">
                        {formatMoney(tx.balanceAfter, currency)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            meta={walletResult}
            onPageChange={setWalletPage}
            onPageSizeChange={(size) => {
              setWalletPageSize(size);
              setWalletPage(1);
            }}
            testId="earnings-wallet-pagination"
          />
        </section>
      )}
    </div>
  );
}
