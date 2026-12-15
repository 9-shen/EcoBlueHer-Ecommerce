'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Coins, Copy, RotateCcw, Search } from 'lucide-react';
import { PayoutPreferenceCard } from '@/components/account/PayoutPreferenceCard';
import { TablePagination } from '@/components/ui/TablePagination';
import { queryAccountOrders } from '@/lib/account-table-query';
import { formatCashbackRuleLabel, getCustomerCashbackStats } from '@/lib/cashback';
import {
  buildMlmTree,
  formatAffiliateCommissionLabel,
  formatMoney,
  getAffiliateDefaultCommissionType,
} from '@/lib/commission-engine';
import { calculateCustomerPayoutBalances } from '@/lib/payout-balances';
import { useApp } from '@/lib/store';

export default function AccountOverviewPage() {
  const { state, currentUser, currency, joinAffiliateProgram, updateProfile, showToast } = useApp();
  const [copied, setCopied] = useState(false);
  const [nameInput, setNameInput] = useState(currentUser?.name ?? '');
  const [phoneInput, setPhoneInput] = useState(currentUser?.phone ?? '');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderPage, setOrderPage] = useState(1);
  const [orderPageSize, setOrderPageSize] = useState(5);

  const myOrders = useMemo(() => {
    if (!currentUser) return [];
    const email = currentUser.email.toLowerCase();
    return state.orders.filter(
      (o) => o.userId === currentUser.id || o.customerEmail.toLowerCase() === email
    );
  }, [state.orders, currentUser]);

  const pagedOrders = useMemo(
    () =>
      queryAccountOrders(myOrders, {
        search: orderSearch,
        status: orderStatusFilter,
        page: orderPage,
        pageSize: orderPageSize,
      }),
    [myOrders, orderSearch, orderStatusFilter, orderPage, orderPageSize]
  );

  const hasOrderFilters = orderSearch.trim().length > 0 || orderStatusFilter !== 'all';

  if (!currentUser) return null;

  const myCommissions = state.commissions.filter(
    (c) => c.beneficiaryId === currentUser.id && c.status !== 'reversed'
  );
  const pendingEarnings = myCommissions
    .filter((c) => c.status === 'pending')
    .reduce((sum, c) => sum + c.amount, 0);

  const myTree = buildMlmTree({
    rootUserId: currentUser.id,
    users: state.users,
    orders: state.orders,
    commissions: state.commissions,
    maxDepth: 5,
  });

  const cashbackStats = getCustomerCashbackStats({
    orders: state.orders,
    userId: currentUser.id,
    userEmail: currentUser.email,
    settings: state.settings,
  });

  const payoutBalances = calculateCustomerPayoutBalances({
    user: currentUser,
    orders: state.orders,
    commissions: state.commissions,
    payoutRequests: state.payoutRequests,
    settings: state.settings,
  });

  const handleCopyCode = () => {
    const link = `${window.location.origin}/register?ref=${currentUser.referralCode}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    setCopied(true);
    showToast('Referral registration link copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name: nameInput.trim() || currentUser.name, phone: phoneInput.trim() });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900">
            Welcome back, {currentUser.name}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Track orders, monitor affiliate and referral earnings, and manage your studio profile.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 hover:border-teal-800 rounded-md cursor-pointer whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-teal-700" /> : <Copy className="w-3.5 h-3.5" />}
          Invite Link ({currentUser.referralCode})
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Available Wallet</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900 whitespace-nowrap">
            {formatMoney(payoutBalances.combinedShopWallet, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 truncate">
            All earnings combined ·{' '}
            <Link href="/account/earnings" className="text-teal-800 font-medium hover:underline">
              Withdraw per program
            </Link>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Pending Hold</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-amber-700 whitespace-nowrap">
            {formatMoney(pendingEarnings, currency)}
          </p>
        </div>
        <div
          data-testid="overview-cashback-kpi"
          className="bg-white border border-slate-200 rounded-lg p-5"
        >
          <p className="text-xs text-slate-500">Cashback Earned</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800 whitespace-nowrap">
            {formatMoney(cashbackStats.creditedTotal, currency)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 truncate">
            {!state.settings.cashbackEnabled
              ? 'Program paused'
              : cashbackStats.isUnlocked
                ? `${formatCashbackRuleLabel(state.settings, currency)} active`
                : 'Unlocks on 2nd order'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">My Orders</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-slate-900">
            {myOrders.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Network Members</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800">
            {myTree?.totalDownlineCount ?? 0}
          </p>
        </div>
      </div>

      {/* Loyalty Cashback Status Banner */}
      {(state.settings.cashbackEnabled || cashbackStats.creditedTotal > 0 || cashbackStats.pendingTotal > 0) && (
        <section
          data-testid="overview-cashback-card"
          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 shrink-0">
              <Coins className="w-4 h-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">Loyalty Cashback</h2>
                <span
                  className={`text-xs font-medium ${
                    cashbackStats.isUnlocked ? 'text-teal-800' : 'text-slate-500'
                  }`}
                >
                  ·{' '}
                  {!state.settings.cashbackEnabled
                    ? 'Currently Disabled'
                    : cashbackStats.isUnlocked
                      ? `Unlocked (${formatCashbackRuleLabel(state.settings, currency)} on Order #${cashbackStats.nextOrderNumber})`
                      : `Unlocks on 2nd Order (${formatCashbackRuleLabel(state.settings, currency)})`}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {cashbackStats.isUnlocked
                  ? 'Every qualifying order you place now earns wallet cashback automatically.'
                  : 'Your first order qualifies your account; cashback starts automatically on your 2nd purchase.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 shrink-0">
            <div>
              <p className="text-[11px] text-slate-500">Credited</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-teal-800 whitespace-nowrap">
                {formatMoney(cashbackStats.creditedTotal, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Pending</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-amber-700 whitespace-nowrap">
                {formatMoney(cashbackStats.pendingTotal, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Rewarded Orders</p>
              <p className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                {cashbackStats.rewardedOrderCount}
              </p>
            </div>
            <Link
              href="/account/earnings"
              className="px-3.5 py-2 text-xs font-medium text-slate-800 border border-slate-200 hover:border-teal-800 hover:text-teal-800 rounded-md whitespace-nowrap"
            >
              View Cashback Ledger
            </Link>
          </div>
        </section>
      )}

      {/* Affiliate Activation Callout */}
      {currentUser.affiliateStatus !== 'approved' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Join the Affiliate Program</h2>
            <p className="mt-1 text-sm text-slate-600">
              Earn{' '}
              {formatAffiliateCommissionLabel(
                state.settings.affiliateDefaultRate,
                getAffiliateDefaultCommissionType(state.settings),
                currency
              )}{' '}
              commission on every purchase made through your custom product, category, or homepage
              links.
            </p>
          </div>
          <button
            type="button"
            onClick={joinAffiliateProgram}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            Activate Affiliate Account
          </button>
        </div>
      )}

      {/* Recent Orders */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Orders ({myOrders.length})
            </h2>
            <Link href="/account/orders" className="text-xs font-medium text-teal-800 hover:underline">
              View full details
            </Link>
          </div>

          {myOrders.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => {
                    setOrderSearch(e.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="Search order # or item..."
                  aria-label="Search recent orders"
                  className="pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-44 focus:outline-none focus:border-teal-700"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => {
                  setOrderStatusFilter(e.target.value);
                  setOrderPage(1);
                }}
                aria-label="Filter recent orders by status"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
              >
                <option value="all">All Statuses</option>
                <option value="processing">Processing</option>
                <option value="pending_payment">Pending Payment</option>
                <option value="awaiting_wire">Awaiting Wire</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="refunded">Refunded</option>
              </select>
              {hasOrderFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderSearch('');
                    setOrderStatusFilter('all');
                    setOrderPage(1);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
        {myOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            You haven’t placed an order yet.{' '}
            <Link href="/shop" className="text-teal-800 font-medium hover:underline">
              Explore the collection
            </Link>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-6 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-6 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedOrders.items.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-6 text-center text-xs text-slate-500">
                        No orders match your selected filters.
                      </td>
                    </tr>
                  ) : (
                    pagedOrders.items.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3 px-6 font-mono text-xs font-medium text-slate-900">
                          {ord.number}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                          {ord.createdAt.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-slate-700">
                          {ord.status.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-6 font-mono tabular-nums text-right text-slate-900">
                          {formatMoney(ord.total, currency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <TablePagination
              meta={pagedOrders}
              onPageChange={setOrderPage}
              onPageSizeChange={(n) => {
                setOrderPageSize(n);
                setOrderPage(1);
              }}
              testId="overview-orders-pagination"
            />
          </>
        )}
      </section>

      {/* Profile Settings */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900">Profile Details</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-slate-700 mb-1">
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </form>
      </section>
      {/* Preferred Payout Method */}
      <PayoutPreferenceCard
        userId={currentUser.id}
        userName={currentUser.name}
        preference={currentUser.payoutPreference}
      />
    </div>
  );
}
