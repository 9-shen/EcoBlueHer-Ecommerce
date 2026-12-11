'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, Plus, Search } from 'lucide-react';
import { canCreateAdminOrder } from '@/lib/admin-order';
import { formatMoney } from '@/lib/commission-engine';
import { useApp } from '@/lib/store';
import type { OrderStatus } from '@/lib/types';

const ORDER_STATUSES: OrderStatus[] = [
  'pending_payment',
  'awaiting_wire',
  'processing',
  'on_hold',
  'shipped',
  'delivered',
  'completed',
  'cancelled',
  'refunded',
  'failed',
];

const STATUS_BADGE_MAP: Record<OrderStatus, string> = {
  pending_payment: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  awaiting_wire: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  processing: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800',
  on_hold: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  shipped: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
  delivered: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800',
  completed: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  cancelled: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  refunded: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
  failed: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

export default function AdminOrdersPage() {
  const { state, currentUser, currency } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.number.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q)
      );
    });
  }, [state.orders, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Orders Management
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Open any order to inspect products, customer shipping details, fulfillment status,
            affiliate attribution, per-item cashback, and referral upline commissions.
          </p>
        </div>

        {canCreateAdminOrder(currentUser) && (
          <Link
            href="/admin/orders/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Create Order
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order # or customer..."
            aria-label="Search orders"
            className="pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md w-64"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter orders by status"
          className="px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md capitalize"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace('_', ' ')}
            </option>
          ))}
        </select>
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-5 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Items</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Attribution</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-5 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((ord) => {
                const totalQty = ord.items.reduce((sum, item) => sum + item.quantity, 0);
                return (
                  <tr key={ord.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5">
                      <Link
                        href={`/admin/orders/${ord.id}`}
                        className="font-mono text-xs font-semibold text-teal-800 dark:text-teal-400 hover:underline"
                      >
                        {ord.number}
                      </Link>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-xs text-slate-500 font-mono">
                          {ord.createdAt.slice(0, 10)}
                        </span>
                        {ord.orderType === 'wholesale' && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            Wholesale
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {ord.customerName}
                      </p>
                      <p className="text-xs text-slate-500">{ord.shippingAddress.city}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                      {totalQty} {totalQty === 1 ? 'item' : 'items'}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="uppercase font-mono text-slate-800 dark:text-slate-200">
                        {ord.paymentMethod.replace('_', ' ')}
                      </span>
                      <span className="block text-slate-500 capitalize">
                        {ord.paymentStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                      {ord.affiliateCode ? ord.affiliateCode : 'Direct'}
                      {ord.sponsorChainSnapshot.length > 0 &&
                        ` · Tier ${ord.sponsorChainSnapshot.length}L`}
                      {(ord.cashbackAmount ?? 0) > 0 && ` · CB`}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={`inline-block px-2 py-0.5 rounded border capitalize font-medium ${STATUS_BADGE_MAP[ord.status]}`}
                      >
                        {ord.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                      {formatMoney(ord.total, currency)}
                    </td>
                    <td className="py-3 px-5 text-right">
                      <Link
                        href={`/admin/orders/${ord.id}`}
                        aria-label={`View details for order ${ord.number}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 hover:text-teal-800 dark:hover:text-teal-400 rounded-md"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    No orders match your current search or status filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
