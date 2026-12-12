'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Gift,
  Landmark,
  Mail,
  MapPin,
  Package,
  PackageCheck,
  PauseCircle,
  Phone,
  Printer,
  RotateCcw,
  RotateCw,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { formatMoney } from '@/lib/commission-engine';
import { buildAdminOrderDetailView, canCustomerViewOrder } from '@/lib/order-detail';
import {
  FULFILLMENT_STEPS,
  ORDER_STATUS_META,
  type OrderStatusTone,
} from '@/lib/order-status';
import { useApp } from '@/lib/store';
import { formatPaymentMethodLabel } from '@/lib/wallet-payment';
import type { OrderStatus } from '@/lib/types';

const TONE_BADGE_CLASSES: Record<OrderStatusTone, string> = {
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  blue: 'bg-sky-50 text-sky-900 border-sky-200',
  teal: 'bg-teal-50 text-teal-900 border-teal-200',
  emerald: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  red: 'bg-red-50 text-red-900 border-red-200',
  neutral: 'bg-slate-100 text-slate-800 border-slate-200',
};

const TONE_DOT_CLASSES: Record<OrderStatusTone, string> = {
  amber: 'bg-amber-500',
  blue: 'bg-sky-600',
  teal: 'bg-teal-700',
  emerald: 'bg-emerald-600',
  red: 'bg-red-600',
  neutral: 'bg-slate-500',
};

function StatusIcon({ status, className = 'w-3.5 h-3.5' }: { status: OrderStatus; className?: string }) {
  switch (status) {
    case 'pending_payment':
      return <Clock className={className} />;
    case 'awaiting_wire':
      return <Landmark className={className} />;
    case 'processing':
      return <Package className={className} />;
    case 'on_hold':
      return <PauseCircle className={className} />;
    case 'shipped':
      return <Truck className={className} />;
    case 'delivered':
      return <PackageCheck className={className} />;
    case 'completed':
      return <CheckCircle2 className={className} />;
    case 'cancelled':
      return <XCircle className={className} />;
    case 'refunded':
      return <RotateCcw className={className} />;
    case 'failed':
      return <AlertTriangle className={className} />;
  }
}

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

export default function AccountSingleOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const orderId = typeof params?.id === 'string' ? decodeURIComponent(params.id) : '';
  const { state, currentUser, currency, addToCart, addToWholesaleCart } = useApp();

  const order = useMemo(() => {
    const matched = state.orders.find((o) => o.id === orderId || o.number === orderId) ?? null;
    if (!matched || !canCustomerViewOrder(matched, currentUser)) return null;
    return matched;
  }, [state.orders, orderId, currentUser]);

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

  if (!currentUser) return null;

  if (!order || !detail) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
        <Package className="w-10 h-10 text-slate-400 mx-auto" />
        <h1 className="font-display text-2xl font-medium text-slate-900">Order not found</h1>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          We could not find this order under your account. Check your orders list to inspect your
          available orders.
        </p>
        <Link
          href="/account/orders"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Orders
        </Link>
      </div>
    );
  }

  const meta = ORDER_STATUS_META[order.status];
  const remainingDue =
    (order.walletAmountUsed ?? 0) > 0
      ? Math.max(0, order.total - (order.walletAmountUsed ?? 0))
      : order.total;

  const handleReorder = () => {
    if (order.orderType === 'wholesale') {
      order.items.forEach((item) =>
        addToWholesaleCart(item.productId, item.quantity, item.variationId)
      );
    } else {
      order.items.forEach((item) => addToCart(item.productId, item.quantity, item.variationId));
    }
  };

  return (
    <div className="space-y-6" data-testid="client-order-detail-page">
      {/* Top Action & Title Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-800 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to My Orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-medium text-slate-900">
              Order {order.number}
            </h1>
            <span
              data-testid="client-order-detail-status"
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium border rounded-full whitespace-nowrap ${
                TONE_BADGE_CLASSES[meta.tone]
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full ${TONE_DOT_CLASSES[meta.tone]}`}
              />
              <StatusIcon status={order.status} className="w-3.5 h-3.5" />
              {meta.label}
            </span>
            <span className="px-2.5 py-0.5 text-xs font-medium rounded border border-slate-200 bg-slate-50 text-slate-700 capitalize">
              Payment: {order.paymentStatus.replace('_', ' ')}
            </span>
            {order.orderType === 'wholesale' && (
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded bg-teal-900 text-white">
                Wholesale Order
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            Placed on {formatDateTime(order.createdAt)} · {detail.totalUnits}{' '}
            {detail.totalUnits === 1 ? 'item' : 'items'} ·{' '}
            {formatPaymentMethodLabel(order.paymentMethod)} · {meta.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 rounded-md cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Receipt
          </button>
          <button
            type="button"
            onClick={handleReorder}
            data-testid="client-order-detail-reorder"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Reorder All Items
          </button>
        </div>
      </div>

      {/* Fulfillment Progress Stepper */}
      {meta.stepIndex !== null && (
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Fulfillment Progress
            </h2>
            <span className="text-xs font-medium text-teal-800">{meta.label}</span>
          </div>
          <ol className="grid grid-cols-4 gap-3" aria-label="Order fulfillment progress">
            {FULFILLMENT_STEPS.map((step, idx) => {
              const reached = idx <= meta.stepIndex!;
              const isCurrent = idx === meta.stepIndex;
              return (
                <li key={step} className="space-y-1.5">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      reached ? 'bg-teal-800' : 'bg-slate-100'
                    }`}
                  />
                  <p
                    className={`text-xs font-medium ${
                      isCurrent
                        ? 'text-teal-900 font-semibold'
                        : reached
                          ? 'text-slate-700'
                          : 'text-slate-400'
                    }`}
                  >
                    {step}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Main 12-Col Layout (Matches Backend Order Details) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLS: Order Items Table + Order & Delivery Info */}
        <div className="xl:col-span-8 space-y-6">
          {/* Order Products Table with Featured Images, Quantity & Totals */}
          <section
            data-testid="client-order-items-card"
            className="bg-white border border-slate-200 rounded-xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Order Items ({detail.totalUnits} {detail.totalUnits === 1 ? 'unit' : 'units'})
              </h2>
              <span className="text-xs text-slate-500 font-mono">
                {detail.items.length} {detail.items.length === 1 ? 'product' : 'products'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" data-testid="client-order-items-table">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-6 font-medium">Product</th>
                    <th className="py-3 px-4 font-medium text-right">Unit Price</th>
                    <th className="py-3 px-4 font-medium text-center">Quantity</th>
                    {(order.cashbackAmount ?? 0) > 0 && (
                      <th className="py-3 px-4 font-medium text-right">Cashback</th>
                    )}
                    <th className="py-3 px-6 font-medium text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.items.map((line, idx) => (
                    <tr
                      key={`${line.item.productId}-${line.item.variationId ?? idx}`}
                      data-testid={`client-order-item-row-${idx}`}
                      className="hover:bg-slate-50/50"
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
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
                                className="font-medium text-slate-900 hover:text-teal-800 hover:underline line-clamp-2"
                              >
                                {line.item.title}
                              </Link>
                            ) : (
                              <p className="font-medium text-slate-900">{line.item.title}</p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                              <span className="font-mono">SKU: {line.item.sku}</span>
                              {line.categoryNames[0] && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                  {line.categoryNames[0]}
                                </span>
                              )}
                              {line.item.variationLabel && (
                                <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-100">
                                  {line.item.variationLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatMoney(line.item.unitPrice, currency)}
                      </td>
                      <td className="py-4 px-4 text-center font-mono tabular-nums text-xs font-semibold text-slate-900 whitespace-nowrap">
                        × {line.item.quantity}
                      </td>
                      {(order.cashbackAmount ?? 0) > 0 && (
                        <td className="py-4 px-4 text-right font-mono tabular-nums text-xs text-teal-800 whitespace-nowrap">
                          +{formatMoney(line.cashbackShare, currency)}
                        </td>
                      )}
                      <td className="py-4 px-6 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatMoney(line.item.total, currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Footer */}
            <div className="px-6 py-5 bg-slate-50/70 border-t border-slate-200">
              <dl className="max-w-sm ml-auto space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">
                    Items Subtotal ({detail.totalUnits}{' '}
                    {detail.totalUnits === 1 ? 'item' : 'items'})
                  </dt>
                  <dd className="font-mono tabular-nums text-slate-800">
                    {formatMoney(order.subtotal, currency)}
                  </dd>
                </div>

                {order.discount > 0 && (
                  <div className="flex justify-between text-teal-700">
                    <dt>Discount {order.couponCode ? `(${order.couponCode})` : ''}</dt>
                    <dd className="font-mono tabular-nums">
                      -{formatMoney(order.discount, currency)}
                    </dd>
                  </div>
                )}

                <div className="flex justify-between">
                  <dt className="text-slate-500">Shipping</dt>
                  <dd className="font-mono tabular-nums text-slate-800">
                    {order.shipping === 0
                      ? detail.freeShippingLabel ?? 'Free'
                      : formatMoney(order.shipping, currency)}
                  </dd>
                </div>

                {order.tax > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Tax (Historical)</dt>
                    <dd className="font-mono tabular-nums text-slate-800">
                      {formatMoney(order.tax, currency)}
                    </dd>
                  </div>
                )}

                <div className="flex justify-between pt-3 border-t border-slate-200 text-sm font-semibold text-slate-900">
                  <dt>Order Total</dt>
                  <dd className="font-mono tabular-nums">{formatMoney(order.total, currency)}</dd>
                </div>

                {(order.walletAmountUsed ?? 0) > 0 && (
                  <>
                    <div className="flex justify-between text-teal-800 pt-1">
                      <dt>Wallet Applied{order.walletRefunded ? ' (Refunded)' : ''}</dt>
                      <dd className="font-mono tabular-nums font-semibold">
                        -{formatMoney(order.walletAmountUsed!, currency)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Remaining via {formatPaymentMethodLabel(order.paymentMethod)}</dt>
                      <dd className="font-mono tabular-nums font-medium">
                        {formatMoney(remainingDue, currency)}
                      </dd>
                    </div>
                  </>
                )}
              </dl>
            </div>
          </section>

          {/* 3-Column Order, Customer & Shipping Address Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-100">
              Order & Delivery Information
            </h2>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
              {/* General */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  General
                </p>
                <dl className="space-y-2 text-xs">
                  <div>
                    <dt className="text-slate-500">Order Reference</dt>
                    <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                      {order.number}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Date Placed</dt>
                    <dd className="text-slate-800 mt-0.5">{formatDateTime(order.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Payment Method</dt>
                    <dd className="flex items-center gap-1.5 text-slate-800 mt-0.5">
                      <CreditCard className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{formatPaymentMethodLabel(order.paymentMethod)}</span>
                    </dd>
                  </div>
                  {order.couponCode && (
                    <div>
                      <dt className="text-slate-500">Coupon Applied</dt>
                      <dd className="font-mono font-semibold text-teal-800 mt-0.5">
                        {order.couponCode} (-{formatMoney(order.discount, currency)})
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-slate-500">Order Sequence</dt>
                    <dd className="font-mono text-slate-800 mt-0.5">
                      Order #{order.customerOrderSequence ?? 1}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Customer */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Customer Details
                </p>
                <div className="space-y-2 text-xs">
                  <p className="text-sm font-semibold text-slate-900">{order.customerName}</p>
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="break-all">{order.customerEmail}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{order.customerPhone || order.shippingAddress.phone || '—'}</span>
                  </div>
                </div>
              </div>

              {/* Shipping Address */}
              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Shipping Address
                </p>
                <div className="text-xs text-slate-700 space-y-1.5">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="space-y-0.5">
                      <p className="font-semibold text-slate-900">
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
                      Delivery Phone:{' '}
                      <span className="text-slate-700">{order.shippingAddress.phone}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLS: Cashback Reward, Wallet Summary, Order Timeline */}
        <aside className="xl:col-span-4 space-y-6">
          {/* Cashback Reward Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Gift className="w-4 h-4 text-teal-700" />
                Cashback Reward
              </h2>
              {order.cashbackStatus && (
                <span className="px-2 py-0.5 text-[11px] font-medium rounded border capitalize bg-teal-50 text-teal-800 border-teal-200">
                  {order.cashbackStatus}
                </span>
              )}
            </div>

            {(order.cashbackAmount ?? 0) > 0 ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-600">
                    Order #{order.customerOrderSequence ?? 2} Per-Item Reward
                  </span>
                  <span className="font-mono tabular-nums text-lg font-semibold text-teal-800">
                    {order.cashbackStatus === 'reversed' ? '' : '+'}
                    {formatMoney(order.cashbackAmount!, currency)}
                  </span>
                </div>
                <p className="text-slate-500">
                  {order.cashbackType === 'fixed' && order.cashbackRateOrAmount
                    ? `${formatMoney(order.cashbackRateOrAmount, currency)} / item × ${detail.totalUnits} items`
                    : order.cashbackRateOrAmount
                      ? `${order.cashbackRateOrAmount}% per product item`
                      : 'Credited directly to your customer wallet.'}
                </p>
              </div>
            ) : (
              <div className="space-y-1 text-xs text-slate-500">
                <p className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Coins className="w-3.5 h-3.5 text-slate-400" />
                  No cashback earned on this order
                </p>
                <p>
                  {(order.customerOrderSequence ?? 1) <= 1
                    ? 'Your 1st order unlocks per-product cashback rewards starting from your 2nd order.'
                    : 'Cashback was not active when this order was placed.'}
                </p>
              </div>
            )}
          </section>

          {/* Payment & Wallet Summary */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Wallet className="w-4 h-4 text-teal-700" />
              Payment Summary
            </h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Payment Method</dt>
                <dd className="font-medium text-slate-900">
                  {formatPaymentMethodLabel(order.paymentMethod)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Payment Status</dt>
                <dd className="capitalize font-medium text-slate-800">
                  {order.paymentStatus.replace('_', ' ')}
                </dd>
              </div>
              {(order.walletAmountUsed ?? 0) > 0 && (
                <div className="flex justify-between text-teal-800">
                  <dt>Paid from Wallet</dt>
                  <dd className="font-mono font-semibold">
                    {formatMoney(order.walletAmountUsed!, currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-100 font-semibold text-slate-900">
                <dt>Total Paid / Due</dt>
                <dd className="font-mono tabular-nums">{formatMoney(order.total, currency)}</dd>
              </div>
            </dl>
          </section>

          {/* Order Notes & Timeline */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Order Updates & Timeline ({order.notes.length})
            </h2>
            <ul className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {order.notes.map((note) => (
                <li
                  key={note.id}
                  className="p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{note.author}</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatDateTime(note.createdAt)}
                    </span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{note.text}</p>
                </li>
              ))}
              {order.notes.length === 0 && (
                <li className="text-xs text-slate-500">No updates recorded on this order yet.</li>
              )}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
