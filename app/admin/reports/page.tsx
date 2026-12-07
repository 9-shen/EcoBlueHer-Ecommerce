'use client';

import React from 'react';
import { Download } from 'lucide-react';
import { formatMoney } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';

export default function AdminReportsPage() {
  const { state, currency } = useApp();

  const validOrders = state.orders.filter(
    (o) => !['cancelled', 'refunded', 'failed'].includes(o.status)
  );
  const grossSales = validOrders.reduce((s, o) => s + o.total, 0);
  const taxCollected = validOrders.reduce((s, o) => s + o.tax, 0);
  const shippingCollected = validOrders.reduce((s, o) => s + o.shipping, 0);

  const activeComms = state.commissions.filter((c) => c.status !== 'reversed');
  const pendingLiability = state.payoutRequests
    .filter((p) => p.status === 'requested' || p.status === 'approved')
    .reduce((s, p) => s + p.amount, 0);
  const walletLiability = state.users.reduce((s, u) => s + u.walletBalance, 0);

  const mlmByLevel = [1, 2, 3].map((lvl) => {
    const entries = activeComms.filter((c) => c.source === 'mlm' && c.level === lvl);
    return {
      level: lvl,
      count: entries.length,
      total: entries.reduce((s, c) => s + c.amount, 0),
    };
  });

  const handleExportReport = () => {
    const lines = [
      'Metric,Value (MAD)',
      `Gross Sales,${grossSales.toFixed(2)}`,
      `VAT Collected,${taxCollected.toFixed(2)}`,
      `Shipping Collected,${shippingCollected.toFixed(2)}`,
      `Pending Payout Requests,${pendingLiability.toFixed(2)}`,
      `Total Wallet Balances,${walletLiability.toFixed(2)}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ecoblueher-financial-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Analytics & Financial Reports
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Sales revenue, taxes, affiliate conversions, Referral tier payouts, and outstanding
            wallet liabilities.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportReport}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Report CSV
        </button>
      </div>

      {/* Top Financial Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500">Gross Sales</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold">
            {formatMoney(grossSales, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500">VAT & Shipping Collected</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold">
            {formatMoney(taxCollected + shippingCollected, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500">Wallet Liability</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-amber-700 dark:text-amber-400">
            {formatMoney(walletLiability, currency)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500">Open Payout Requests</p>
          <p className="mt-1.5 font-mono tabular-nums text-xl font-semibold text-teal-800 dark:text-teal-400">
            {formatMoney(pendingLiability, currency)}
          </p>
        </div>
      </div>

      {/* Referral Commissions by Tier */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Referral Commissions by Tier
          </h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-3 px-6 font-medium">Referral Tier</th>
              <th className="py-3 px-4 font-medium text-right">Commission Events</th>
              <th className="py-3 px-6 font-medium text-right">Total Commission Earned</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {mlmByLevel.map((row) => (
              <tr key={row.level}>
                <td className="py-3 px-6 font-mono text-xs font-medium">Tier {row.level}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-right">{row.count}</td>
                <td className="py-3 px-6 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400">
                  {formatMoney(row.total, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* All Commission Audit Log */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recent Commission Ledger ({state.commissions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Beneficiary</th>
                <th className="py-3 px-4 font-medium">Source</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.commissions.slice(0, 12).map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-5 font-mono text-xs">{c.orderNumber}</td>
                  <td className="py-3 px-4 text-xs font-medium">{c.beneficiaryName}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">
                    {c.source === 'affiliate' ? 'Affiliate' : `Referral T${c.level}`}
                  </td>
                  <td className="py-3 px-4 text-xs capitalize">{c.status}</td>
                  <td className="py-3 px-5 font-mono tabular-nums text-right font-semibold text-teal-800 dark:text-teal-400">
                    {formatMoney(c.amount, currency)}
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
