'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Download, Search } from 'lucide-react';
import { TablePagination } from '@/components/ui/TablePagination';
import {
  calculateCashbackPayoutSummary,
  calculateOrderCashback,
  formatCashbackRuleLabel,
  queryCashbackOrders,
} from '@/lib/cashback';
import { formatMoney } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';
import type { CommissionValueType } from '@/lib/types';

type CashbackStatusFilter = 'all' | 'credited' | 'pending' | 'reversed';

export default function AdminCashbackProgramPage() {
  const { state, currency, exchangeRates, updateSettings } = useApp();

  const [enabledDraft, setEnabledDraft] = useState<boolean | null>(null);
  const [typeDraft, setTypeDraft] = useState<CommissionValueType | null>(null);
  const [valueDraft, setValueDraft] = useState<string | null>(null);
  const [previewSubtotal, setPreviewSubtotal] = useState('1000');
  const [previewItems, setPreviewItems] = useState('4');

  const [statusFilter, setStatusFilter] = useState<CashbackStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const cashbackEnabled = enabledDraft ?? state.settings.cashbackEnabled ?? true;
  const cashbackType = typeDraft ?? state.settings.cashbackType ?? 'percentage';
  const cashbackValue = valueDraft ?? String(state.settings.cashbackValue ?? 5);

  const parsedValue = Math.max(0, Number(cashbackValue) || 0);
  const clampedValue = cashbackType === 'percentage' ? Math.min(100, parsedValue) : parsedValue;

  const summary = useMemo(
    () =>
      calculateCashbackPayoutSummary({
        orders: state.orders,
        payoutRequests: state.payoutRequests,
      }),
    [state.orders, state.payoutRequests]
  );

  const ledgerResult = useMemo(
    () =>
      queryCashbackOrders(state.orders, {
        search,
        status: statusFilter,
        page,
        pageSize,
      }),
    [state.orders, search, statusFilter, page, pageSize]
  );

  const allCashbackOrders = useMemo(
    () =>
      state.orders
        .filter((o) => (o.cashbackAmount ?? 0) > 0)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.orders]
  );

  const uniqueRewardedCustomers = useMemo(() => {
    const keys = new Set<string>();
    for (const o of allCashbackOrders) {
      if (o.cashbackStatus === 'reversed') continue;
      keys.add(o.userId ?? o.customerEmail.toLowerCase());
    }
    return keys.size;
  }, [allCashbackOrders]);

  const sampleMad = Math.max(0, Number(previewSubtotal) || 0);
  const sampleItemCount = Math.max(1, Math.floor(Number(previewItems) || 1));
  const previewFirst = calculateOrderCashback({
    subtotal: sampleMad,
    itemCount: sampleItemCount,
    priorQualifyingOrderCount: 0,
    settings: { cashbackEnabled, cashbackType, cashbackValue: clampedValue },
  });
  const previewRepeat = calculateOrderCashback({
    subtotal: sampleMad,
    itemCount: sampleItemCount,
    priorQualifyingOrderCount: 1,
    settings: { cashbackEnabled, cashbackType, cashbackValue: clampedValue },
  });

  const handleSaveRules = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      cashbackEnabled,
      cashbackType,
      cashbackValue: clampedValue,
    });
    setEnabledDraft(null);
    setTypeDraft(null);
    setValueDraft(null);
  };

  const handleExportCsv = () => {
    const rows = [
      ['Order #', 'Customer', 'Email', 'Sequence', 'Order Base (MAD)', 'Rule', 'Status', 'Cashback (MAD)', 'Date'],
      ...allCashbackOrders.map((o) => [
        o.number,
        o.customerName,
        o.customerEmail,
        `Order #${o.customerOrderSequence ?? 2}`,
        Math.max(0, o.subtotal - o.discount).toFixed(2),
        o.cashbackType === 'fixed'
          ? `${o.cashbackRateOrAmount ?? 0} MAD fixed`
          : `${o.cashbackRateOrAmount ?? state.settings.cashbackValue}%`,
        o.cashbackStatus ?? 'credited',
        (o.cashbackAmount ?? 0).toFixed(2),
        o.createdAt.slice(0, 10),
      ]),
    ];
    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cashback-rewards.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Cashback Program
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Configure loyalty cashback rules (starting from the 2nd order) and audit customer
            cashback rewards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/admin/cashback-payouts"
            className="px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md whitespace-nowrap"
          >
            Cashback Payouts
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
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Cashback Credited</p>
          <p
            data-testid="admin-cashback-credited"
            className="mt-2 font-mono tabular-nums text-2xl font-semibold text-teal-800 dark:text-teal-400"
          >
            {formatMoney(summary.creditedCashback, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Credited directly to customer wallets</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Cashback</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(summary.pendingCashback, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Reversed: {formatMoney(summary.reversedCashback, currency)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Rewarded Orders</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {summary.rewardedOrdersCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Across {uniqueRewardedCustomers} returning{' '}
            {uniqueRewardedCustomers === 1 ? 'customer' : 'customers'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Active Cashback Rule</p>
          <p
            data-testid="admin-cashback-active-rule"
            className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white"
          >
            {formatCashbackRuleLabel(state.settings, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {state.settings.cashbackEnabled ? 'Applied from 2nd order onward' : 'Program disabled'}
          </p>
        </div>
      </div>

      {/* Inline Cashback Rules Card */}
      <form
        onSubmit={handleSaveRules}
        data-testid="admin-cashback-rules-form"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cashback Program Rules
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              1st purchase earns 0.00 MAD and qualifies the customer; 2nd+ purchases earn the
              configured reward into their wallet.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              data-testid="admin-cashback-enabled-toggle"
              checked={cashbackEnabled}
              onChange={(e) => setEnabledDraft(e.target.checked)}
              className="w-4 h-4 accent-teal-800 cursor-pointer"
            />
            <span>{cashbackEnabled ? 'Cashback Enabled' : 'Cashback Disabled'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="admin-cb-type"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Reward Type
              </label>
              <select
                id="admin-cb-type"
                data-testid="admin-cashback-type-select"
                value={cashbackType}
                disabled={!cashbackEnabled}
                onChange={(e) => setTypeDraft(e.target.value as CommissionValueType)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 disabled:opacity-50"
              >
                <option value="fixed">Fixed Amount (MAD) per Product Item</option>
                <option value="percentage">Percentage (%) per Product Item</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-cb-value"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                {cashbackType === 'percentage'
                  ? 'Cashback Percentage per Product (%)'
                  : 'Fixed Cashback per Product Item (MAD)'}
              </label>
              <div className="relative">
                <input
                  id="admin-cb-value"
                  data-testid="admin-cashback-value-input"
                  type="number"
                  min="0"
                  max={cashbackType === 'percentage' ? '100' : undefined}
                  step={cashbackType === 'percentage' ? '0.5' : '1'}
                  disabled={!cashbackEnabled}
                  value={cashbackValue}
                  onChange={(e) => setValueDraft(e.target.value)}
                  className="w-full pl-3 pr-20 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 disabled:opacity-50"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 pointer-events-none">
                  {cashbackType === 'percentage' ? '% / item' : 'MAD / item'}
                </span>
              </div>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-slate-500">
                Changes sync immediately with{' '}
                <Link href="/admin/settings" className="text-teal-800 dark:text-teal-400 underline">
                  Store Settings &rarr; Cashback
                </Link>
                .
              </p>
              <button
                type="submit"
                data-testid="admin-cashback-save-btn"
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
              >
                Save Cashback Rules
              </button>
            </div>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-5 border border-slate-200 dark:border-slate-800 rounded-lg p-4 bg-slate-50/60 dark:bg-slate-950/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Per-Item Preview
              </span>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <label htmlFor="admin-cb-sim-items" className="text-[11px] text-slate-500">
                    Items:
                  </label>
                  <input
                    id="admin-cb-sim-items"
                    type="number"
                    min="1"
                    step="1"
                    value={previewItems}
                    onChange={(e) => setPreviewItems(e.target.value)}
                    className="w-16 px-2 py-1 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <label htmlFor="admin-cb-sim" className="text-[11px] text-slate-500">
                    MAD:
                  </label>
                  <input
                    id="admin-cb-sim"
                    type="number"
                    min="0"
                    step="50"
                    value={previewSubtotal}
                    onChange={(e) => setPreviewSubtotal(e.target.value)}
                    className="w-20 px-2 py-1 text-xs font-mono border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2.5">
                <p className="text-slate-500">1st Order</p>
                <p className="mt-1 font-mono font-semibold text-slate-500">
                  {formatMoney(previewFirst.cashbackAmount, currency, exchangeRates.rates)}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-900 rounded p-2.5">
                <p className="text-slate-500">2nd+ ({sampleItemCount} items)</p>
                <p className="mt-1 font-mono font-semibold text-teal-800 dark:text-teal-400">
                  +{formatMoney(previewRepeat.cashbackAmount, currency, exchangeRates.rates)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </form>

      {/* Customer Cashback Rewards Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'credited', 'pending', 'reversed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setPage(1);
                }}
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
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search order # or customer..."
              aria-label="Search cashback rewards"
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        {ledgerResult.totalItems === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No cashback reward orders match your current filter.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-5 font-medium">Order</th>
                    <th className="py-3 px-4 font-medium">Customer</th>
                    <th className="py-3 px-4 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Order Base</th>
                    <th className="py-3 px-4 font-medium">Rule Applied</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Cashback</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ledgerResult.items.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-3 px-5 font-mono text-xs text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        <Link
                          href={`/admin/orders/${ord.id}`}
                          className="font-semibold text-teal-800 dark:text-teal-400 hover:underline"
                        >
                          {ord.number}
                        </Link>{' '}
                        <span className="text-slate-400">
                          (Order #{ord.customerOrderSequence ?? 2})
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {ord.customerName}
                        </p>
                        <p className="text-xs text-slate-500">{ord.customerEmail}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {ord.createdAt.slice(0, 10)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatMoney(Math.max(0, ord.subtotal - ord.discount), currency)}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {ord.cashbackType === 'fixed'
                          ? `${formatMoney(ord.cashbackRateOrAmount ?? 0, currency)} / item`
                          : `${ord.cashbackRateOrAmount ?? state.settings.cashbackValue}% / item`}
                      </td>
                      <td className="py-3 px-4 text-xs capitalize whitespace-nowrap">
                        <span
                          className={
                            ord.cashbackStatus === 'reversed'
                              ? 'text-slate-400'
                              : ord.cashbackStatus === 'pending'
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-teal-800 dark:text-teal-400 font-medium'
                          }
                        >
                          {ord.cashbackStatus ?? 'credited'}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-5 font-mono tabular-nums text-right font-semibold whitespace-nowrap ${
                          ord.cashbackStatus === 'reversed'
                            ? 'text-slate-400 line-through'
                            : 'text-teal-800 dark:text-teal-400'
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
            <TablePagination
              meta={ledgerResult}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              testId="admin-cashback-ledger-pagination"
            />
          </>
        )}
      </section>
    </div>
  );
}
