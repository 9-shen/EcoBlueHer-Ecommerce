'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Search } from 'lucide-react';
import {
  calculateCashbackPayoutSummary,
  countCustomerQualifyingOrders,
  formatCashbackRuleLabel,
} from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import {
  formatPayoutMethodLabel,
  formatPayoutStatusLabel,
  getPayoutStatusTone,
  isDeclinedPayoutStatus,
  isPendingPayoutStatus,
} from '@/lib/payout-preferences';
import { useApp } from '@/lib/store';

type StatusFilter = 'all' | 'pending' | 'approved' | 'paid' | 'declined';

export default function AdminCashbackPayoutsPage() {
  const { state, currency, updatePayoutStatus } = useApp();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const summary = useMemo(
    () =>
      calculateCashbackPayoutSummary({
        orders: state.orders,
        payoutRequests: state.payoutRequests,
      }),
    [state.orders, state.payoutRequests]
  );

  const cashbackRequests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.payoutRequests.filter((req) => {
      if (req.source !== 'cashback') return false;
      if (statusFilter === 'pending' && !isPendingPayoutStatus(req.status)) return false;
      if (statusFilter === 'declined' && !isDeclinedPayoutStatus(req.status)) return false;
      if (
        statusFilter !== 'all' &&
        statusFilter !== 'pending' &&
        statusFilter !== 'declined' &&
        req.status !== statusFilter
      ) {
        return false;
      }
      if (
        q &&
        !req.userName.toLowerCase().includes(q) &&
        !req.accountDetails.toLowerCase().includes(q) &&
        !req.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.payoutRequests, statusFilter, query]);

  const customerCashbackBalances = useMemo(() => {
    return state.users
      .map((user) => {
        const userSummary = calculateCashbackPayoutSummary({
          orders: state.orders,
          payoutRequests: state.payoutRequests,
          userId: user.id,
          userEmail: user.email,
        });
        const qualifyingOrders = countCustomerQualifyingOrders({
          orders: state.orders,
          userId: user.id,
          customerEmail: user.email,
        });
        return {
          user,
          qualifyingOrders,
          ...userSummary,
        };
      })
      .filter(
        (row) =>
          row.totalEarned > 0 ||
          row.outstandingLiability > 0 ||
          row.paidPayouts > 0 ||
          row.qualifyingOrders > 0
      )
      .sort(
        (a, b) =>
          b.totalEarned + b.paidPayouts + b.outstandingLiability -
          (a.totalEarned + a.paidPayouts + a.outstandingLiability)
      );
  }, [state.users, state.orders, state.payoutRequests]);

  const handleExportCsv = () => {
    const rows = [
      [
        'Payout ID',
        'Customer',
        'Method',
        'Destination',
        'Status',
        'Amount (MAD)',
        'Requested',
        'Processed',
      ],
      ...cashbackRequests.map((r) => [
        r.id,
        r.userName,
        r.method,
        r.accountDetails,
        r.status,
        r.amount.toFixed(2),
        r.createdAt.slice(0, 10),
        r.processedAt ? r.processedAt.slice(0, 10) : '',
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cashback-payouts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Cashback Payouts
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Review, approve, and settle withdrawal requests submitted from customer loyalty
            cashback balances.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/cashback"
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Cashback Rules
          </Link>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Cashback Earned</p>
          <p
            data-testid="admin-cb-payout-total-earned"
            className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white"
          >
            {formatMoney(summary.totalEarned, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Credited: {formatMoney(summary.creditedCashback, currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Cashback</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(summary.pendingCashback, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rule: {formatCashbackRuleLabel(state.settings, currency)} · min{' '}
            {formatMoney(state.settings.affiliateMinPayout, currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding Liability</p>
          <p
            data-testid="admin-cb-payout-liability"
            className="mt-2 font-mono tabular-nums text-2xl font-semibold text-teal-800 dark:text-teal-400"
          >
            {formatMoney(summary.outstandingLiability, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono">
            Req {formatMoney(summary.requestedPayouts, currency)} · Appr{' '}
            {formatMoney(summary.approvedPayouts, currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Paid Cashback Payouts</p>
          <p
            data-testid="admin-cb-payout-paid"
            className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white"
          >
            {formatMoney(summary.paidPayouts, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Settled via Bank, PayPal, or Credit</p>
        </div>
      </div>

      {/* Cashback Payout Requests Queue */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'pending', 'approved', 'paid', 'declined'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer whitespace-nowrap transition-colors ${
                  statusFilter === status
                    ? 'bg-slate-900 text-white dark:bg-teal-800 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer or RIB..."
              aria-label="Search cashback payout requests"
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        {cashbackRequests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No cashback payout requests match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-5 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Method & Destination</th>
                  <th className="py-3 px-4 font-medium">Requested</th>
                  <th className="py-3 px-4 font-medium">Processed</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cashbackRequests.map((req) => {
                  const pending = isPendingPayoutStatus(req.status);
                  const declined = isDeclinedPayoutStatus(req.status);
                  return (
                    <tr key={req.id} data-testid={`admin-cashback-payout-row-${req.id}`}>
                      <td className="py-3 px-5">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {req.userName}
                        </p>
                        <p className="text-xs font-mono text-slate-400">{req.id}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                        <span>{formatPayoutMethodLabel(req.method)}</span>
                        <span className="block text-slate-400 font-mono">{req.accountDetails}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {req.createdAt.slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {req.processedAt ? req.processedAt.slice(0, 10) : '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-xs font-medium ${getPayoutStatusTone(req.status)}`}
                      >
                        {formatPayoutStatusLabel(req.status)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatMoney(req.amount, currency)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap space-x-1.5">
                        {(pending || declined) && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(req.id, 'approved')}
                            className="px-2.5 py-1 text-xs font-medium text-teal-900 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {req.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(req.id, 'paid')}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                        {!pending && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(req.id, 'pending')}
                            className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded cursor-pointer"
                          >
                            Pending
                          </button>
                        )}
                        {!declined && req.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => updatePayoutStatus(req.id, 'declined')}
                            className="px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded cursor-pointer"
                          >
                            Decline
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Customer Cashback Balances */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Customer Cashback Balances
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Loyalty cashback rewards vs. settled cashback payouts per customer.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Qualifying Orders</th>
                <th className="py-3 px-4 font-medium text-right">Cashback Earned</th>
                <th className="py-3 px-4 font-medium text-right">Outstanding</th>
                <th className="py-3 px-4 font-medium text-right">Paid Out</th>
                <th className="py-3 px-5 font-medium text-right">Wallet Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customerCashbackBalances.map((row) => (
                <tr key={row.user.id}>
                  <td className="py-3 px-5">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {row.user.name}
                    </p>
                    <p className="text-xs text-slate-500">{row.user.email}</p>
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {row.rewardedOrdersCount} rewarded / {row.qualifyingOrders} total
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-900 dark:text-slate-100">
                    {formatMoney(row.totalEarned, currency)}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                    {formatMoney(row.outstandingLiability, currency)}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-teal-800 dark:text-teal-400 font-medium">
                    {formatMoney(row.paidPayouts, currency)}
                  </td>
                  <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                    {formatMoney(row.user.walletBalance, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
