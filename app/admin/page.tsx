'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, AlertTriangle } from 'lucide-react';
import { OrderStatusChart } from '@/components/admin/OrderStatusChart';
import { formatMoney } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';

export default function AdminDashboardPage() {
  const { state, currency } = useApp();

  const validOrders = state.orders.filter(
    (o) => !['cancelled', 'refunded', 'failed'].includes(o.status)
  );
  const totalSales = validOrders.reduce((s, o) => s + o.total, 0);
  const avgOrderValue = validOrders.length > 0 ? totalSales / validOrders.length : 0;

  const activeComms = state.commissions.filter((c) => c.status !== 'reversed');
  const affiliateCommTotal = activeComms
    .filter((c) => c.source === 'affiliate')
    .reduce((s, c) => s + c.amount, 0);
  const mlmCommTotal = activeComms
    .filter((c) => c.source === 'mlm')
    .reduce((s, c) => s + c.amount, 0);

  const lowStockProducts = state.products.filter(
    (p) => p.stockQty <= p.lowStockThreshold && p.status === 'published'
  );
  const pendingPayouts = state.payoutRequests.filter((p) => p.status === 'requested');
  const pendingAffiliates = state.users.filter((u) => u.affiliateStatus === 'pending');

  // Group sales by payment method for bar visualization
  const salesByMethod = [
    { label: 'Wallet Balance', key: 'wallet' },
    { label: 'YouCan Pay', key: 'youcan_pay' },
    { label: 'Wire Transfer', key: 'wire' },
    { label: 'COD', key: 'cod' },
    { label: 'PayPal', key: 'paypal' },
  ].map((m) => ({
    ...m,
    amount: validOrders
      .filter((o) => o.paymentMethod === m.key)
      .reduce((s, o) => s + o.total, 0),
    count: validOrders.filter((o) => o.paymentMethod === m.key).length,
  }));

  const maxMethodAmount = Math.max(1, ...salesByMethod.map((m) => m.amount));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 dark:text-slate-100">
            Executive Overview
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Storefront revenue, order fulfillment, affiliate attribution, and Referral Network
            commission health.
          </p>
        </div>
        <Link
          href="/admin/products"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap shrink-0"
        >
          Manage Catalog
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Gross Revenue</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(totalSales, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">{validOrders.length} active orders</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Average Order Value</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
            {formatMoney(avgOrderValue, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across completed & active orders</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Customers & Members</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-slate-900 dark:text-white">
            {state.users.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {state.users.filter((u) => u.affiliateStatus === 'approved').length} approved affiliates
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Affiliate Commissions</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-teal-800 dark:text-teal-400">
            {formatMoney(affiliateCommTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {state.settings.affiliateCookieDays}-day cookie window
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Referral Commissions</p>
          <p className="mt-2 font-mono tabular-nums text-xl font-semibold text-teal-800 dark:text-teal-400">
            {formatMoney(mlmCommTotal, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 capitalize">
            Policy: {state.settings.programPolicy.replace('_', ' ')}
          </p>
        </div>
      </div>

      {/* Orders by Status Distribution (Last 30 Days) */}
      <OrderStatusChart orders={state.orders} currency={currency} days={30} />

      {/* Revenue Breakdown + Action Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Revenue by Payment Gateway
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribution across Moroccan and international methods
              </p>
            </div>
            <Link
              href="/admin/reports"
              className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline"
            >
              Full reports
            </Link>
          </div>

          <div className="space-y-4">
            {salesByMethod.map((item) => {
              const pct = Math.round((item.amount / maxMethodAmount) * 100);
              return (
                <div key={item.key}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {item.label}{' '}
                      <span className="text-slate-400 font-mono">({item.count})</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {formatMoney(item.amount, currency)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-teal-700 dark:bg-teal-500 rounded transition-all"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Operational Alerts
          </h2>

          <div className="space-y-3 text-sm">
            <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  Pending Payout Requests
                </p>
                <p className="text-xs text-slate-500">
                  {pendingPayouts.length} request(s) awaiting manual approval
                </p>
              </div>
              <Link
                href="/admin/payments"
                className="text-xs font-semibold text-teal-800 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Review →
              </Link>
            </div>

            <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900 dark:text-slate-100">
                  Affiliate Applications
                </p>
                <p className="text-xs text-slate-500">
                  {pendingAffiliates.length} partner(s) waiting for approval
                </p>
              </div>
              <Link
                href="/admin/affiliate"
                className="text-xs font-semibold text-teal-800 dark:text-teal-400 hover:underline whitespace-nowrap"
              >
                Manage →
              </Link>
            </div>

            <div className="p-3.5 rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20">
              <div className="flex items-center gap-2 text-amber-800 dark:text-amber-400 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4" />
                Low Stock Alerts ({lowStockProducts.length})
              </div>
              {lowStockProducts.length === 0 ? (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  All published products are above low-stock thresholds.
                </p>
              ) : (
                <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {lowStockProducts.map((p) => (
                    <li key={p.id} className="flex justify-between">
                      <span className="truncate pr-2">{p.title}</span>
                      <span className="font-mono font-semibold text-amber-800 dark:text-amber-400 shrink-0">
                        {p.stockQty} left
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Recent Orders */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recent Orders
          </h2>
          <Link
            href="/admin/orders"
            className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline"
          >
            All orders →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-6 font-medium">Order #</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Attribution</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-6 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {state.orders.slice(0, 6).map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-6 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    {ord.number}
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ord.customerName}
                    </p>
                    <p className="text-xs text-slate-500">{ord.shippingAddress.city}</p>
                  </td>
                  <td className="py-3 px-4 text-xs uppercase font-mono text-slate-600 dark:text-slate-300">
                    {ord.paymentMethod.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                    {ord.affiliateCode ? `Ref ${ord.affiliateCode}` : ord.sponsorChainSnapshot.length > 0 ? `Referral (${ord.sponsorChainSnapshot.length}T)` : 'Direct'}
                  </td>
                  <td className="py-3 px-4 text-xs capitalize text-slate-700 dark:text-slate-300">
                    {ord.status.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-6 font-mono tabular-nums text-right font-medium text-slate-900 dark:text-white">
                    {formatMoney(ord.total, currency)}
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
