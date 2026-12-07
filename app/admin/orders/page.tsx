'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Eye, Plus, Search, X } from 'lucide-react';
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

export default function AdminOrdersPage() {
  const { state, currentUser, currency, updateOrderStatus, addOrderNote } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');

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

  const selectedOrder = state.orders.find((o) => o.id === selectedOrderId) ?? null;
  const selectedOrderComms = selectedOrder
    ? state.commissions.filter((c) => c.orderId === selectedOrder.id)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Orders Management
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Transitioning orders to Delivered or Completed approves pending commissions into wallets;
            Refunding or Cancelling reverses them automatically.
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
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium">Attribution</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-5 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="py-3 px-5">
                    <p className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {ord.number}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">{ord.createdAt.slice(0, 10)}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900 dark:text-slate-100">{ord.customerName}</p>
                    <p className="text-xs text-slate-500">{ord.shippingAddress.city}</p>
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
                    {ord.sponsorChainSnapshot.length > 0 && ` · Tier ${ord.sponsorChainSnapshot.length}L`}
                  </td>
                  <td className="py-3 px-4 text-xs capitalize text-slate-700 dark:text-slate-200">
                    {ord.status.replace('_', ' ')}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                    {formatMoney(ord.total, currency)}
                  </td>
                  <td className="py-3 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(ord.id)}
                      aria-label={`Inspect order ${ord.number}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-teal-700 rounded-md cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.number} details`}
        >
          <div className="fixed inset-0 bg-slate-950/40" onClick={() => setSelectedOrderId(null)} />
          <div className="relative z-10 w-full max-w-xl bg-white dark:bg-slate-900 h-full overflow-y-auto border-l border-slate-200 dark:border-slate-800 p-6 space-y-6">
            <div className="flex items-start justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-white">
                  {selectedOrder.number}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedOrder.customerName} · {selectedOrder.customerEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label="Close order details"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status Transition */}
            <div>
              <label htmlFor="ord-status-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Order Fulfillment Status
              </label>
              <select
                id="ord-status-select"
                value={selectedOrder.status}
                onChange={(e) =>
                  updateOrderStatus(
                    selectedOrder.id,
                    e.target.value as OrderStatus,
                    `Status changed to ${e.target.value.replace('_', ' ')}`
                  )
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 capitalize"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            {/* Items */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-xs font-semibold text-slate-500">Line Items</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {selectedOrder.items.map((item) => (
                  <li key={item.productId} className="flex justify-between">
                    <span>
                      {item.title} × {item.quantity}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(item.total, currency)}
                    </span>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Subtotal</dt>
                  <dd className="font-mono">{formatMoney(selectedOrder.subtotal, currency)}</dd>
                </div>
                {selectedOrder.discount > 0 && (
                  <div className="flex justify-between text-teal-700">
                    <dt>Discount</dt>
                    <dd className="font-mono">-{formatMoney(selectedOrder.discount, currency)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-slate-500">Shipping & VAT</dt>
                  <dd className="font-mono">
                    {formatMoney(selectedOrder.shipping + selectedOrder.tax, currency)}
                  </dd>
                </div>
                <div className="flex justify-between font-semibold text-sm pt-2 border-t border-slate-100 dark:border-slate-800">
                  <dt>Total</dt>
                  <dd className="font-mono">{formatMoney(selectedOrder.total, currency)}</dd>
                </div>
                {(selectedOrder.walletAmountUsed ?? 0) > 0 && (
                  <div className="flex justify-between text-xs text-slate-700 dark:text-slate-300 pt-1">
                    <dt>
                      Wallet Balance Applied{selectedOrder.walletRefunded ? ' (Refunded)' : ''}
                    </dt>
                    <dd className="font-mono font-semibold text-teal-800 dark:text-teal-400">
                      -{formatMoney(selectedOrder.walletAmountUsed!, currency)}
                    </dd>
                  </div>
                )}
                {(selectedOrder.cashbackAmount ?? 0) > 0 && (
                  <div className="flex justify-between text-xs text-teal-800 dark:text-teal-400 pt-1">
                    <dt>
                      Customer Cashback (Order #{selectedOrder.customerOrderSequence ?? 2} ·{' '}
                      <span className="capitalize">{selectedOrder.cashbackStatus ?? 'credited'}</span>)
                    </dt>
                    <dd className="font-mono font-semibold">
                      +{formatMoney(selectedOrder.cashbackAmount!, currency)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>

            {/* Commission Audit */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-xs font-semibold text-slate-500">
                Affiliate & Referral Commission Audit ({selectedOrderComms.length})
              </h3>
              {selectedOrderComms.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">No commissions generated for this order.</p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {selectedOrderComms.map((c) => (
                    <li
                      key={c.id}
                      className="p-3 rounded-md border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {c.beneficiaryName}
                        </p>
                        <p className="text-slate-500">
                          {c.source === 'affiliate' ? 'Affiliate' : `Referral Tier ${c.level}`} ·{' '}
                          {c.type === 'percentage' ? `${c.rateOrAmount}%` : `${c.rateOrAmount} MAD`} ·
                          Policy: {c.policyApplied}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-teal-800 dark:text-teal-400">
                          {formatMoney(c.amount, currency)}
                        </p>
                        <p className="capitalize text-slate-500">{c.status}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Admin Notes */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
              <h3 className="text-xs font-semibold text-slate-500">Timeline & Notes</h3>
              <ul className="mt-2 space-y-2 text-xs">
                {selectedOrder.notes.map((n) => (
                  <li key={n.id} className="p-2.5 bg-slate-50 dark:bg-slate-800/60 rounded">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{n.author}:</span>{' '}
                    <span className="text-slate-600 dark:text-slate-300">{n.text}</span>
                  </li>
                ))}
              </ul>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addOrderNote(selectedOrder.id, noteInput);
                  setNoteInput('');
                }}
                className="mt-3 flex gap-2"
              >
                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Add internal fulfillment note..."
                  aria-label="Order note"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 dark:bg-teal-800 rounded-md cursor-pointer"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
