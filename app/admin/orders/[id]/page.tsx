'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Gift,
  Link2,
  Mail,
  MapPin,
  MessageSquarePlus,
  Network,
  Package,
  Pencil,
  Phone,
  Printer,
  RotateCcw,
  Truck,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { AdminOrderEditor } from '@/components/admin/AdminOrderEditor';
import { SafeImage } from '@/components/SafeImage';
import { canCreateAdminOrder } from '@/lib/admin-order';
import type { UpdateAdminOrderInput } from '@/lib/admin-order-edit';
import { formatMoney } from '@/lib/commission-engine';
import { buildAdminOrderDetailView } from '@/lib/order-detail';
import { useApp } from '@/lib/store';
import type { CommissionStatus, OrderStatus } from '@/lib/types';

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

const STATUS_STYLE: Record<OrderStatus, string> = {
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

const COMMISSION_STATUS_STYLE: Record<CommissionStatus, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  paid: 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800',
  reversed: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800',
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminSingleOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = typeof params?.id === 'string' ? decodeURIComponent(params.id) : '';
  const {
    state,
    currentUser,
    currency,
    updateOrderStatus,
    updateAdminOrder,
    addOrderNote,
  } = useApp();
  const [noteInput, setNoteInput] = useState('');
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const canEditOrder = canCreateAdminOrder(currentUser);

  const order = useMemo(
    () => state.orders.find((o) => o.id === orderId || o.number === orderId) ?? null,
    [state.orders, orderId]
  );

  const detail = useMemo(() => {
    if (!order) return null;
    return buildAdminOrderDetailView({
      order,
      users: state.users,
      products: state.products,
      categories: state.categories,
      commissions: state.commissions,
      settings: state.settings,
    });
  }, [order, state.users, state.products, state.categories, state.commissions, state.settings]);

  if (!order || !detail) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
        <Package className="w-10 h-10 text-slate-400 mx-auto" />
        <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
          Order not found
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          The requested order record could not be located. It may have been removed or the URL is
          invalid.
        </p>
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </Link>
      </div>
    );
  }

  const handleStatusChange = (nextStatus: OrderStatus, reason?: string) => {
    updateOrderStatus(
      order.id,
      nextStatus,
      reason ?? `Order status updated to ${nextStatus.replace('_', ' ')}`
    );
    if (nextStatus === 'delivered' || nextStatus === 'completed') {
      setStatusFeedback(
        `Status set to ${nextStatus.replace('_', ' ')}. Pending affiliate/referral commissions and cashback were approved automatically.`
      );
    } else if (nextStatus === 'cancelled' || nextStatus === 'refunded') {
      setStatusFeedback(
        `Status set to ${nextStatus.replace('_', ' ')}. Commissions, cashback, and wallet credits were reversed automatically.`
      );
    } else {
      setStatusFeedback(`Order status updated to ${nextStatus.replace('_', ' ')}.`);
    }
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) return;
    addOrderNote(order.id, trimmed);
    setNoteInput('');
  };

  const handleSaveOrderEdit = (input: UpdateAdminOrderInput) => {
    const res = updateAdminOrder(order.id, input);
    if (res.ok) {
      setIsEditing(false);
      setStatusFeedback(
        `Order ${order.number} updated. Line items, totals, inventory, cashback, and commissions were recalculated automatically.`
      );
    }
    return res;
  };

  const remainingDue =
    (order.walletAmountUsed ?? 0) > 0
      ? Math.max(0, order.total - (order.walletAmountUsed ?? 0))
      : order.total;

  return (
    <div className="space-y-6">
      {/* Top Action & Title Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-800 dark:hover:text-teal-400 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 dark:text-slate-100">
              Order {order.number}
            </h1>
            <span
              className={`px-2.5 py-0.5 text-xs font-semibold rounded border capitalize ${STATUS_STYLE[order.status]}`}
            >
              {order.status.replace('_', ' ')}
            </span>
            <span className="px-2.5 py-0.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 capitalize">
              Payment: {order.paymentStatus.replace('_', ' ')}
            </span>
            {order.orderType === 'wholesale' && (
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded bg-teal-900 text-white">
                Wholesale
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Placed on {formatDateTime(order.createdAt)} · {detail.totalUnits}{' '}
            {detail.totalUnits === 1 ? 'item' : 'items'} · Payment via{' '}
            <span className="uppercase font-mono text-slate-700 dark:text-slate-200">
              {order.paymentMethod.replace('_', ' ')}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          {canEditOrder && !isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              data-testid="admin-edit-order-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Order
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-400 rounded-md cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Order
          </button>
          {detail.customer && (
            <Link
              href={`/admin/customers/${detail.customer.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-teal-800 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-950/60 rounded-md"
            >
              <UserIcon className="w-3.5 h-3.5" />
              Customer Profile
            </Link>
          )}
        </div>
      </div>

      {statusFeedback && (
        <div
          role="status"
          className="px-4 py-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200 flex items-center justify-between gap-3"
        >
          <span>{statusFeedback}</span>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            className="text-teal-700 dark:text-teal-300 underline text-xs shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main 12-Col WooCommerce Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLS: Order Details, Line Items, Affiliate / Cashback / Upline */}
        <div className="xl:col-span-8 space-y-6">
          {isEditing ? (
            <AdminOrderEditor
              order={order}
              products={state.products}
              settings={state.settings}
              currency={currency}
              onCancel={() => setIsEditing(false)}
              onSave={handleSaveOrderEdit}
            />
          ) : (
            <>
              {/* WooCommerce-style 3-Column Order Overview Card */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
                  Order & Customer Information
                </h2>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
              {/* General Column */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  General
                </p>
                <dl className="space-y-2 text-xs">
                  <div>
                    <dt className="text-slate-500">Order Reference</dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                      {order.number}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Date Created</dt>
                    <dd className="text-slate-800 dark:text-slate-200 mt-0.5">
                      {formatDateTime(order.createdAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Payment Method</dt>
                    <dd className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 mt-0.5 uppercase font-mono">
                      <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                      {order.paymentMethod.replace('_', ' ')}
                    </dd>
                  </div>
                  {order.couponCode && (
                    <div>
                      <dt className="text-slate-500">Coupon Applied</dt>
                      <dd className="font-mono font-semibold text-teal-800 dark:text-teal-400 mt-0.5">
                        {order.couponCode} (-{formatMoney(order.discount, currency)})
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500">Customer Order Sequence</dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                      Order #{order.customerOrderSequence ?? 1}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Customer Column */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Customer Details
                </p>
                <div className="space-y-2 text-xs">
                  <div>
                    {detail.customer ? (
                      <Link
                        href={`/admin/customers/${detail.customer.id}`}
                        className="text-sm font-semibold text-teal-800 dark:text-teal-400 hover:underline"
                      >
                        {order.customerName}
                      </Link>
                    ) : (
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {order.customerName}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {detail.customer ? 'Registered Customer Account' : 'Guest Checkout'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <a href={`mailto:${order.customerEmail}`} className="hover:underline break-all">
                      {order.customerEmail}
                    </a>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{order.customerPhone || order.shippingAddress.phone || '—'}</span>
                  </div>
                  {detail.customer && (
                    <div className="pt-1.5 mt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1">
                      <p className="text-slate-500">
                        Referral Code:{' '}
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {detail.customer.referralCode}
                        </span>
                      </p>
                      <p className="text-slate-500 flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-slate-400" />
                        Wallet Balance:{' '}
                        <span className="font-mono font-semibold text-slate-900 dark:text-white">
                          {formatMoney(detail.customer.walletBalance, currency)}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Shipping Address Column */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Shipping Address
                </p>
                <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {order.shippingAddress.fullName || order.customerName}
                      </p>
                      <p>{order.shippingAddress.line1}</p>
                      <p>
                        {order.shippingAddress.city}
                        {order.shippingAddress.postalCode
                          ? `, ${order.shippingAddress.postalCode}`
                          : ''}
                      </p>
                      <p>{order.shippingAddress.country}</p>
                    </div>
                  </div>
                  {order.shippingAddress.phone && (
                    <p className="pl-5 text-slate-500">
                      Delivery Phone: <span className="text-slate-700 dark:text-slate-300">{order.shippingAddress.phone}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Line Items & Totals Table Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Order Items ({detail.totalUnits} {detail.totalUnits === 1 ? 'unit' : 'units'})
                </h2>
                <span className="text-xs text-slate-500 font-mono">
                  {detail.items.length} {detail.items.length === 1 ? 'product line' : 'product lines'}
                </span>
              </div>
              {canEditOrder && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  data-testid="admin-edit-items-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-950/60 rounded-md cursor-pointer print:hidden"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Items & Prices
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-6 font-medium">Product</th>
                    <th className="py-3 px-4 font-medium text-right">Unit Price</th>
                    <th className="py-3 px-4 font-medium text-center">Qty</th>
                    {(order.cashbackAmount ?? 0) > 0 && (
                      <th className="py-3 px-4 font-medium text-right">Cashback</th>
                    )}
                    <th className="py-3 px-6 font-medium text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {detail.items.map((line, idx) => (
                    <tr
                      key={`${line.item.productId}-${line.item.variationId ?? idx}`}
                      className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20"
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0">
                            <SafeImage
                              src={line.imageSrc}
                              alt={line.item.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            {line.slug ? (
                              <Link
                                href={`/product/${line.slug}`}
                                className="font-medium text-slate-900 dark:text-white hover:text-teal-800 dark:hover:text-teal-400 hover:underline line-clamp-2"
                              >
                                {line.item.title}
                              </Link>
                            ) : (
                              <p className="font-medium text-slate-900 dark:text-white">
                                {line.item.title}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                              <span className="font-mono">SKU: {line.item.sku}</span>
                              {line.item.variationLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {line.item.variationLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                        {formatMoney(line.item.unitPrice, currency)}
                      </td>
                      <td className="py-4 px-4 text-center font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                        × {line.item.quantity}
                      </td>
                      {(order.cashbackAmount ?? 0) > 0 && (
                        <td className="py-4 px-4 text-right font-mono tabular-nums text-xs text-teal-800 dark:text-teal-400">
                          +{formatMoney(line.cashbackShare, currency)}
                        </td>
                      )}
                      <td className="py-4 px-6 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                        {formatMoney(line.item.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Footer */}
            <div className="px-6 py-5 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800">
              <dl className="max-w-sm ml-auto space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">
                    Items Subtotal ({detail.totalUnits} {detail.totalUnits === 1 ? 'item' : 'items'})
                  </dt>
                  <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatMoney(order.subtotal, currency)}
                  </dd>
                </div>

                {order.discount > 0 && (
                  <div className="flex justify-between text-teal-700 dark:text-teal-400">
                    <dt>
                      Discount {order.couponCode ? `(${order.couponCode})` : ''}
                    </dt>
                    <dd className="font-mono tabular-nums">
                      -{formatMoney(order.discount, currency)}
                    </dd>
                  </div>
                )}

                <div className="flex justify-between">
                  <dt className="text-slate-500">Shipping</dt>
                  <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {order.shipping === 0
                      ? detail.freeShippingLabel ?? 'Free'
                      : formatMoney(order.shipping, currency)}
                  </dd>
                </div>

                {order.tax > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Tax (Historical)</dt>
                    <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatMoney(order.tax, currency)}
                    </dd>
                  </div>
                )}

                <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white">
                  <dt>Order Total</dt>
                  <dd className="font-mono tabular-nums">{formatMoney(order.total, currency)}</dd>
                </div>

                {(order.walletAmountUsed ?? 0) > 0 && (
                  <>
                    <div className="flex justify-between text-teal-800 dark:text-teal-400 pt-1">
                      <dt>
                        Wallet Applied{order.walletRefunded ? ' (Refunded)' : ''}
                      </dt>
                      <dd className="font-mono tabular-nums font-semibold">
                        -{formatMoney(order.walletAmountUsed!, currency)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <dt>Remaining via {order.paymentMethod.replace('_', ' ').toUpperCase()}</dt>
                      <dd className="font-mono tabular-nums font-medium">
                        {formatMoney(remainingDue, currency)}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </div>
          </section>
            </>
          )}

          {/* Affiliate, Cashback & Referral Upline Breakdown */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Affiliate, Cashback & Referral Upline Details
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Complete attribution audit for affiliate partners, per-product customer cashback,
                and multi-tier upline referral sponsors on this order.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Affiliate Card */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Link2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    Affiliate Attribution
                  </span>
                  {detail.affiliateCommission && (
                    <span
                      className={`px-2 py-0.5 text-[11px] font-medium rounded border capitalize ${COMMISSION_STATUS_STYLE[detail.affiliateCommission.status]}`}
                    >
                      {detail.affiliateCommission.status}
                    </span>
                  )}
                </div>

                {detail.affiliateUser || detail.affiliateCommission ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        {detail.affiliateUser ? (
                          <Link
                            href={`/admin/customers/${detail.affiliateUser.id}`}
                            className="font-semibold text-teal-800 dark:text-teal-400 hover:underline"
                          >
                            {detail.affiliateUser.name}
                          </Link>
                        ) : (
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {detail.affiliateCommission?.beneficiaryName}
                          </p>
                        )}
                        <p className="text-slate-500 font-mono">
                          Code: {order.affiliateCode || detail.affiliateUser?.referralCode || '—'}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums text-base font-semibold text-teal-800 dark:text-teal-400">
                        {formatMoney(detail.affiliateCommission?.amount ?? 0, currency)}
                      </p>
                    </div>
                    {detail.affiliateCommission && (
                      <p className="text-slate-500">
                        Rule:{' '}
                        {detail.affiliateCommission.type === 'percentage'
                          ? `${detail.affiliateCommission.rateOrAmount}%`
                          : `${formatMoney(detail.affiliateCommission.rateOrAmount, currency)} / unit`}{' '}
                        · Policy: <span className="font-mono">{detail.affiliateCommission.policyApplied}</span>
                      </p>
                    )}
                    {detail.affiliateUser?.email && (
                      <p className="text-slate-500">{detail.affiliateUser.email}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Direct order — no affiliate partner link was attributed to this checkout.
                  </p>
                )}
              </div>

              {/* Cashback Card */}
              <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Gift className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    Customer Cashback (Per Product)
                  </span>
                  {order.cashbackStatus && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded border capitalize bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800">
                      {order.cashbackStatus}
                    </span>
                  )}
                </div>

                {(order.cashbackAmount ?? 0) > 0 ? (
                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Order #{order.customerOrderSequence ?? 2} Reward
                        </p>
                        <p className="text-slate-500">
                          {order.cashbackType === 'fixed' && order.cashbackRateOrAmount
                            ? `${formatMoney(order.cashbackRateOrAmount, currency)} / item × ${detail.totalUnits} items`
                            : order.cashbackRateOrAmount
                              ? `${order.cashbackRateOrAmount}% per product item`
                              : 'Per-product loyalty reward'}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums text-base font-semibold text-teal-800 dark:text-teal-400">
                        +{formatMoney(order.cashbackAmount!, currency)}
                      </p>
                    </div>
                    <p className="text-slate-500">
                      Beneficiary: {order.customerName} ({order.customerEmail})
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1 text-xs text-slate-500">
                    <p className="font-medium text-slate-700 dark:text-slate-300">
                      0.00 MAD earned on this order
                    </p>
                    <p>
                      {(order.customerOrderSequence ?? 1) <= 1
                        ? '1st order unlocks cashback eligibility for all subsequent orders.'
                        : 'Cashback was disabled or not applicable when this order was placed.'}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Referral Program Upline Chain */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Network className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Referral Program Upline Chain ({detail.uplineChain.length}{' '}
                  {detail.uplineChain.length === 1 ? 'sponsor' : 'sponsors'})
                </h3>
                {detail.totalMlmCommission > 0 && (
                  <span className="font-mono text-xs font-semibold text-teal-800 dark:text-teal-400">
                    Total Upline: {formatMoney(detail.totalMlmCommission, currency)}
                  </span>
                )}
              </div>

              {detail.uplineChain.length === 0 ? (
                <div className="p-4 rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  This customer has no referral upline sponsors attached to their account.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {detail.uplineChain.map((tier) => (
                    <div
                      key={`${tier.level}-${tier.sponsorId}`}
                      className="p-3.5 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-1 rounded font-mono font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                          Tier {tier.level}
                        </span>
                        <div>
                          {tier.user ? (
                            <Link
                              href={`/admin/customers/${tier.user.id}`}
                              className="font-semibold text-slate-900 dark:text-white hover:text-teal-800 dark:hover:text-teal-400 hover:underline"
                            >
                              {tier.user.name}
                            </Link>
                          ) : (
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {tier.commission?.beneficiaryName ?? tier.sponsorId}
                            </p>
                          )}
                          <p className="text-slate-500 mt-0.5">
                            {tier.user?.email ?? 'Sponsor account'}
                            {tier.user?.referralCode ? ` · ${tier.user.referralCode}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        {tier.commissions.length > 0 ? (
                          <>
                            <div className="text-right space-y-0.5">
                              <p className="font-mono font-semibold text-teal-800 dark:text-teal-400">
                                {formatMoney(tier.totalAmount, currency)}
                              </p>
                              {tier.commissions.map((comm) => (
                                <p key={comm.id} className="text-[11px] text-slate-500">
                                  {comm.categoryName ? `${comm.categoryName} · ` : ''}
                                  {comm.type === 'percentage'
                                    ? `${comm.rateOrAmount}%`
                                    : `${formatMoney(comm.rateOrAmount, currency)} / unit`}
                                  {tier.commissions.length > 1
                                    ? ` (${formatMoney(comm.amount, currency)})`
                                    : ''}
                                </p>
                              ))}
                            </div>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-medium rounded border capitalize ${COMMISSION_STATUS_STYLE[tier.commissions[0].status]}`}
                            >
                              {tier.commissions[0].status}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-400">No commission generated</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLS: Status Control, Rewards Summary, Notes Timeline */}
        <aside className="xl:col-span-4 space-y-6">
          {/* Status & Quick Actions Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Order Status & Actions
            </h2>

            <div>
              <label
                htmlFor="single-order-status"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                Fulfillment Status
              </label>
              <select
                id="single-order-status"
                value={order.status}
                onChange={(e) => handleStatusChange(e.target.value as OrderStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 capitalize"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1 print:hidden">
              {order.status !== 'shipped' &&
                order.status !== 'delivered' &&
                order.status !== 'completed' &&
                order.status !== 'cancelled' &&
                order.status !== 'refunded' && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('shipped', 'Dispatched via courier')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    Mark Shipped
                  </button>
                )}

              {order.status !== 'delivered' &&
                order.status !== 'completed' &&
                order.status !== 'cancelled' &&
                order.status !== 'refunded' && (
                  <button
                    type="button"
                    onClick={() =>
                      handleStatusChange('delivered', 'Marked delivered — approving commissions')
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark Delivered & Approve Commissions
                  </button>
                )}

              {order.status === 'delivered' && (
                <button
                  type="button"
                  onClick={() => handleStatusChange('completed', 'Order finalized as completed')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Completed
                </button>
              )}

              {order.status !== 'refunded' && order.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() =>
                    handleStatusChange('refunded', 'Order refunded — reversing commissions & cashback')
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/70 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Refund & Reverse Rewards
                </button>
              )}
            </div>
          </section>

          {/* Rewards & Net Margin Summary */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Commission & Margin Summary
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Net Merchandise Value</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-white">
                  {formatMoney(Math.max(0, order.subtotal - order.discount), currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Affiliate Commission</dt>
                <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {formatMoney(detail.totalAffiliateCommission, currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Referral Upline Payouts</dt>
                <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {formatMoney(detail.totalMlmCommission, currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Customer Cashback</dt>
                <dd className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {formatMoney(detail.totalCashback, currency)}
                </dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                <dt>Total Rewards Allocation</dt>
                <dd className="font-mono tabular-nums text-teal-800 dark:text-teal-400">
                  {formatMoney(detail.totalRewardsCost, currency)}
                </dd>
              </div>
              <div className="flex justify-between font-semibold text-slate-900 dark:text-white">
                <dt>Net After Rewards</dt>
                <dd className="font-mono tabular-nums">
                  {formatMoney(detail.netAfterRewards, currency)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Order Notes & Timeline Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Order Notes & Timeline ({order.notes.length})
            </h2>

            <ul className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {order.notes.map((note) => (
                <li
                  key={note.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {note.author}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatDateTime(note.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{note.text}</p>
                </li>
              ))}
              {order.notes.length === 0 && (
                <li className="text-xs text-slate-500">No notes recorded on this order yet.</li>
              )}
            </ul>

            <form onSubmit={handleAddNote} className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 print:hidden">
              <label htmlFor="single-order-note" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Add Internal Fulfillment Note
              </label>
              <textarea
                id="single-order-note"
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Write a shipping, courier, or customer follow-up note..."
                className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 resize-none"
              />
              <button
                type="submit"
                disabled={!noteInput.trim()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-800 hover:bg-slate-800 dark:hover:bg-teal-900 disabled:opacity-50 rounded-md cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                Add Order Note
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}
