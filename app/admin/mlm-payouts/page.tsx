'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Search } from 'lucide-react';
import { calculateProgramPayoutSummary, formatMoney, roundMoney } from '@/lib/commission-engine';
import {
  formatPayoutMethodLabel,
  formatPayoutStatusLabel,
  getPayoutStatusTone,
  isDeclinedPayoutStatus,
  isPendingPayoutStatus,
} from '@/lib/payout-preferences';
import { useApp } from '@/lib/store';

type StatusFilter = 'all' | 'pending' | 'approved' | 'paid' | 'declined';

export default function AdminMlmPayoutsPage() {
  const { state, currency, updatePayoutStatus } = useApp();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const summary = useMemo(
    () =>
      calculateProgramPayoutSummary({
        source: 'mlm',
        commissions: state.commissions,
        payoutRequests: state.payoutRequests,
      }),
    [state.commissions, state.payoutRequests]
  );

  const tierStats = useMemo(() => {
    return [...state.mlmLevels]
      .sort((a, b) => a.level - b.level)
      .map((tier) => {
        const entries = state.commissions.filter(
          (c) => c.source === 'mlm' && c.level === tier.level && c.status !== 'reversed'
        );
        const total = roundMoney(entries.reduce((sum, c) => sum + c.amount, 0));
        return {
          tier,
          count: entries.length,
          total,
        };
      });
  }, [state.mlmLevels, state.commissions]);

  const mlmRequests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.payoutRequests.filter((req) => {
      if (req.source !== 'mlm') return false;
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

  const mlmEarnerBalances = useMemo(() => {
    return state.users
      .map((user) => {
        const userSummary = calculateProgramPayoutSummary({
          source: 'mlm',
          commissions: state.commissions,
          payoutRequests: state.payoutRequests,
          userId: user.id,
        });
        const l1 = roundMoney(
          state.commissions
            .filter(
              (c) =>
                c.beneficiaryId === user.id &&
                c.source === 'mlm' &&
                c.level === 1 &&
                c.status !== 'reversed'
            )
            .reduce((s, c) => s + c.amount, 0)
        );
        const l2Plus = roundMoney(userSummary.totalEarned - l1);
        return { user, ...userSummary, l1, l2Plus };
      })
      .filter((row) => row.totalEarned > 0 || row.paidPayouts > 0 || row.outstandingLiability > 0);
  }, [state.users, state.commissions, state.payoutRequests]);

  const handleExportCsv = () => {
    const rows = [
      ['Payout ID', 'Member', 'Method', 'Destination', 'Status', 'Amount (MAD)', 'Requested', 'Processed'],
      ...mlmRequests.map((r) => [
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
    a.download = 'referral-payouts.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Referral Payouts
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Track tiered downline commission liabilities and settle Referral Network withdrawals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/mlm"
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Referral Tiers & Network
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
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Referral Pool</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(summary.totalEarned, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Approved: {formatMoney(summary.approvedEarnings, currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Hold</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(summary.pendingHold, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Awaiting delivery confirmation
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Outstanding Liability</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-teal-800 dark:text-teal-400">
            {formatMoney(summary.outstandingLiability, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono">
            Req {formatMoney(summary.requestedPayouts, currency)} · Appr{' '}
            {formatMoney(summary.approvedPayouts, currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Paid Referral Payouts</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(summary.paidPayouts, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Disbursed to network leaders</p>
        </div>
      </div>

      {/* Tier Breakdown Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {tierStats.map(({ tier, count, total }) => (
          <div
            key={tier.level}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-xs font-medium text-slate-900 dark:text-slate-100">
                Level {tier.level} Commission
              </p>
              <p className="text-xs text-slate-500 mt-0.5 font-mono">
                {tier.type === 'percentage' ? `${tier.value}%` : `${tier.value} MAD`} · {count}{' '}
                {count === 1 ? 'entry' : 'entries'}
              </p>
            </div>
            <p className="font-mono tabular-nums text-base font-semibold text-teal-800 dark:text-teal-400 whitespace-nowrap">
              {formatMoney(total, currency)}
            </p>
          </div>
        ))}
      </div>

      {/* MLM Payout Requests Queue */}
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
              placeholder="Search member or destination..."
              aria-label="Search Referral payout requests"
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        {mlmRequests.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No Referral payout requests match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-5 font-medium">Member</th>
                  <th className="py-3 px-4 font-medium">Method & Destination</th>
                  <th className="py-3 px-4 font-medium">Requested</th>
                  <th className="py-3 px-4 font-medium">Processed</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {mlmRequests.map((req) => {
                  const pending = isPendingPayoutStatus(req.status);
                  const declined = isDeclinedPayoutStatus(req.status);
                  return (
                    <tr key={req.id}>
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
                      <td className={`py-3 px-4 text-xs font-medium ${getPayoutStatusTone(req.status)}`}>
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

      {/* Network Earner Settlement Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Network Earner Balances
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tier 1 and downstream tier earnings compared against settled Referral payouts.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Member</th>
                <th className="py-3 px-4 font-medium text-right">Tier 1</th>
                <th className="py-3 px-4 font-medium text-right">Tier 2+</th>
                <th className="py-3 px-4 font-medium text-right">Outstanding</th>
                <th className="py-3 px-4 font-medium text-right">Paid Payouts</th>
                <th className="py-3 px-5 font-medium text-right">Wallet Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {mlmEarnerBalances.map((row) => (
                <tr key={row.user.id}>
                  <td className="py-3 px-5">
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {row.user.name}
                    </p>
                    <p className="text-xs font-mono text-slate-500">{row.user.referralCode}</p>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                    {formatMoney(row.l1, currency)}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-700 dark:text-slate-300">
                    {formatMoney(row.l2Plus, currency)}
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
