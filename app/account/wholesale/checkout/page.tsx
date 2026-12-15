'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  Lock,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { WalletEarningsBreakdown } from '@/components/checkout/WalletEarningsBreakdown';
import {
  calculateOrderCashback,
  countCustomerQualifyingOrders,
  formatCashbackRuleLabel,
} from '@/lib/cashback';
import { calculateOrderTotals, formatMoney, roundMoney } from '@/lib/commission-engine';
import { calculateCustomerPayoutBalances } from '@/lib/payout-balances';
import { useApp } from '@/lib/store';
import {
  calculateWalletCheckoutApplication,
  formatPaymentMethodLabel,
} from '@/lib/wallet-payment';
import {
  DEFAULT_WHOLESALE_MIN_ORDER_QTY,
  evaluateWholesaleCart,
} from '@/lib/wholesale-pricing';
import type { Order, PaymentMethod } from '@/lib/types';

const MOROCCAN_CITIES = [
  'Casablanca',
  'Rabat',
  'Marrakech',
  'Tangier',
  'Fez',
  'Agadir',
  'Meknes',
  'Oujda',
];

export default function WholesaleCheckoutPage() {
  const {
    state,
    currentUser,
    currency,
    wholesaleCart,
    updateWholesaleCartQty,
    removeFromWholesaleCart,
    placeWholesaleOrder,
  } = useApp();

  const enabledGateways = state.paymentGateways.filter((g) => g.enabled);

  const [customerName, setCustomerName] = useState(currentUser?.name ?? '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email ?? '');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phone ?? '');
  const [city, setCity] = useState(currentUser?.addresses[0]?.city ?? 'Casablanca');
  const [line1, setLine1] = useState(
    currentUser?.addresses[0]?.line1 ?? '42 Boulevard d’Anfa, Suite 4'
  );
  const [postalCode, setPostalCode] = useState(currentUser?.addresses[0]?.postalCode ?? '20000');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    enabledGateways[0]?.id ?? 'cod'
  );
  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const minWholesaleQty = Math.max(
    1,
    Math.floor(state.settings.wholesaleMinOrderQty || DEFAULT_WHOLESALE_MIN_ORDER_QTY)
  );

  const summary = useMemo(
    () =>
      evaluateWholesaleCart(
        wholesaleCart,
        state.products,
        minWholesaleQty
      ),
    [wholesaleCart, state.products, minWholesaleQty]
  );

  const selectedGateway = enabledGateways.find((g) => g.id === paymentMethod);

  const baseTotals = calculateOrderTotals({
    items: summary.lines.map((l) => ({
      unitPrice: l.wholesaleUnitPrice,
      quantity: l.quantity,
    })),
    coupon: null,
    flatShippingFee: state.settings.flatShippingFee,
    freeShippingThreshold: state.settings.freeShippingThreshold,
    freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
    freeShippingMinQty: state.settings.freeShippingMinQty,
    vatRate: state.settings.vatRate,
    paymentFee: 0,
  });

  const payoutBalances = useMemo(() => {
    if (!currentUser) return null;
    return calculateCustomerPayoutBalances({
      user: currentUser,
      orders: state.orders,
      commissions: state.commissions,
      payoutRequests: state.payoutRequests,
      settings: state.settings,
    });
  }, [currentUser, state.orders, state.commissions, state.payoutRequests, state.settings]);

  const walletEval = calculateWalletCheckoutApplication({
    baseOrderTotal: baseTotals.total,
    gatewayFee: selectedGateway?.fee ?? 0,
    paymentMethod,
    useWalletBalance,
    walletBalance: currentUser?.walletBalance ?? 0,
    hasAccount: Boolean(currentUser),
  });

  const totals = calculateOrderTotals({
    items: summary.lines.map((l) => ({
      unitPrice: l.wholesaleUnitPrice,
      quantity: l.quantity,
    })),
    coupon: null,
    flatShippingFee: state.settings.flatShippingFee,
    freeShippingThreshold: state.settings.freeShippingThreshold,
    freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
    freeShippingMinQty: state.settings.freeShippingMinQty,
    vatRate: state.settings.vatRate,
    paymentFee: walletEval.effectivePaymentFee,
  });

  const priorQualifyingOrders = useMemo(
    () =>
      countCustomerQualifyingOrders({
        orders: state.orders,
        userId: currentUser?.id ?? null,
        customerEmail,
      }),
    [state.orders, currentUser?.id, customerEmail]
  );

  const cashbackPreview = calculateOrderCashback({
    subtotal: totals.subtotal,
    discount: totals.discount,
    items: summary.lines.map((l) => ({
      quantity: l.quantity,
      unitPrice: l.wholesaleUnitPrice,
      total: l.lineTotal,
    })),
    priorQualifyingOrderCount: priorQualifyingOrders,
    settings: state.settings,
    hasAccount: Boolean(currentUser),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const result = placeWholesaleOrder({
      customerName,
      customerEmail,
      customerPhone,
      city,
      country: 'Morocco',
      line1,
      postalCode,
      paymentMethod,
      useWalletBalance,
    });

    if (!result.ok || !result.order) {
      setFormError(result.error ?? 'Could not place wholesale order.');
      return;
    }

    setConfirmedOrder(result.order);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Single-page confirmation state
  if (confirmedOrder) {
    const orderedUnits = confirmedOrder.items.reduce((sum, item) => sum + item.quantity, 0);
    return (
      <div className="space-y-6">
        <div className="bg-white border border-teal-200 rounded-2xl p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-teal-800 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Wholesale Order Confirmed</span>
              </div>
              <h1 className="font-display text-2xl font-medium text-slate-900">
                Order {confirmedOrder.number}
              </h1>
              <p className="text-sm text-slate-600">
                Your wholesale shipment of {orderedUnits} units has been recorded and inventory
                reserved.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">Order Total</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                {formatMoney(confirmedOrder.total, currency)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-1">
              <h2 className="text-xs font-semibold text-slate-500">Delivery Destination</h2>
              <p className="font-medium text-slate-900">{confirmedOrder.customerName}</p>
              <p className="text-slate-600">{confirmedOrder.shippingAddress.line1}</p>
              <p className="text-slate-600">
                {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.postalCode} ·{' '}
                {confirmedOrder.shippingAddress.country}
              </p>
              <p className="text-slate-500 text-xs pt-1">
                {confirmedOrder.customerEmail} · {confirmedOrder.customerPhone}
              </p>
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-semibold text-slate-500">
                Wholesale Items ({orderedUnits} units)
              </h2>
              <ul className="space-y-1.5 text-xs">
                {confirmedOrder.items.map((item, idx) => (
                  <li
                    key={`${item.productId}-${item.variationId ?? idx}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="text-slate-700 truncate">
                      {item.quantity} × {item.title}
                      {item.variationLabel ? ` (${item.variationLabel})` : ''}
                    </span>
                    <span className="font-mono tabular-nums font-medium text-slate-900 shrink-0">
                      {formatMoney(item.unitPrice * item.quantity, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {(confirmedOrder.walletAmountUsed ?? 0) > 0 && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-teal-800 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 shrink-0" />
                  Paid from Wallet Balance
                </span>
                <span className="font-mono tabular-nums">
                  -{formatMoney(confirmedOrder.walletAmountUsed!, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Remaining via {formatPaymentMethodLabel(confirmedOrder.paymentMethod)}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatMoney(
                    Math.max(0, roundMoney(confirmedOrder.total - confirmedOrder.walletAmountUsed!)),
                    currency
                  )}
                </span>
              </div>
            </div>
          )}

          {state.settings.cashbackEnabled && (confirmedOrder.cashbackAmount ?? 0) > 0 && (
            <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-200 flex items-center justify-between gap-3 text-xs text-teal-950">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-teal-800 shrink-0" />
                <span>
                  <strong>
                    Cashback {confirmedOrder.cashbackStatus === 'credited' ? 'Credited to Wallet' : 'Pending Payment'}
                  </strong>{' '}
                  (Order #{confirmedOrder.customerOrderSequence ?? 2})
                </span>
              </div>
              <span className="font-mono tabular-nums text-sm font-semibold text-teal-800">
                +{formatMoney(confirmedOrder.cashbackAmount!, currency)}
              </span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <Link
              href="/account/orders"
              className="px-5 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-lg transition-colors whitespace-nowrap"
            >
              View in My Orders
            </Link>
            <Link
              href="/account/wholesale"
              className="px-5 py-2.5 text-xs font-semibold text-slate-700 border border-slate-200 hover:border-slate-400 rounded-lg transition-colors whitespace-nowrap"
            >
              Start Another Wholesale Order
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Guard state if fewer than 5 units total
  if (!summary.meetsMinimum) {
    return (
      <div className="space-y-6">
        <div>
          <Link
            href="/account/wholesale"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Wholesale Catalog
          </Link>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-10 max-w-xl space-y-4">
          <div className="flex items-center gap-2.5 text-amber-700">
            <PackageCheck className="w-5 h-5 shrink-0" />
            <h1 className="font-display text-xl font-medium text-slate-900">
              Minimum {minWholesaleQty} {minWholesaleQty === 1 ? 'Product' : 'Products'} Required
            </h1>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            You currently have{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {summary.totalUnits} / {summary.minTotalUnits}
            </span>{' '}
            units in your wholesale cart. Add{' '}
            <span className="font-semibold text-slate-900">{summary.remainingToUnlock}</span> more{' '}
            {summary.remainingToUnlock === 1 ? 'product' : 'products'} across any category to unlock
            wholesale checkout.
          </p>
          <div className="pt-2">
            <Link
              href="/account/wholesale"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Return to Wholesale Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <header className="space-y-2 pb-4 border-b border-slate-200/80">
        <Link
          href="/account/wholesale"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Wholesale Catalog
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h1 className="font-display text-2xl sm:text-[28px] font-medium tracking-tight text-slate-900">
            Wholesale Order Checkout
          </h1>
          <p className="text-xs font-mono tabular-nums text-teal-800 font-medium whitespace-nowrap">
            {summary.totalUnits} total units · Saving {formatMoney(summary.totalSavings, currency)}{' '}
            vs retail
          </p>
        </div>
      </header>

      {/* Single-Page Two-Column Checkout Form */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
      >
        {/* Left: Delivery Details + Payment Method */}
        <div className="xl:col-span-7 space-y-5">
          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700"
            >
              {formError}
            </div>
          )}

          {/* Section 1: Delivery Details */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">1. Delivery & Contact Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ws-checkout-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Contact Name *
                </label>
                <input
                  id="ws-checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>

              <div>
                <label
                  htmlFor="ws-checkout-phone"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Phone *
                </label>
                <input
                  id="ws-checkout-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+212 661 00 00 00"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ws-checkout-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Email *
              </label>
              <input
                id="ws-checkout-email"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label
                htmlFor="ws-checkout-line1"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Delivery Address *
              </label>
              <input
                id="ws-checkout-line1"
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ws-checkout-city"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  City *
                </label>
                <select
                  id="ws-checkout-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-700"
                >
                  {MOROCCAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="ws-checkout-postal"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Postal Code
                </label>
                <input
                  id="ws-checkout-postal"
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-700"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Payment Method */}
          <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">2. Payment Method</h2>
              {currentUser && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                  <Wallet className="w-3.5 h-3.5 text-teal-800" />
                  Wallet Balance:{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {formatMoney(currentUser.walletBalance, currency)}
                  </strong>
                </span>
              )}
            </div>

            {currentUser && (
              <div className="space-y-2.5">
                <label
                  className={`flex items-start gap-3 p-4 rounded-xl border transition-colors ${
                    walletEval.canPayFullyWithWallet
                      ? paymentMethod === 'wallet'
                        ? 'border-teal-700 bg-teal-50/40 cursor-pointer'
                        : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
                      : 'border-slate-200 bg-slate-50/70 opacity-85 cursor-not-allowed'
                  }`}
                >
                  <input
                    type="radio"
                    name="wholesale-payment-method"
                    value="wallet"
                    disabled={!walletEval.canPayFullyWithWallet}
                    checked={paymentMethod === 'wallet'}
                    onChange={() => {
                      setPaymentMethod('wallet');
                      setUseWalletBalance(false);
                    }}
                    className="mt-1 accent-teal-800"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900 inline-flex items-center gap-1.5">
                        <Wallet className="w-4 h-4 text-teal-800 shrink-0" />
                        Pay with Wallet Balance
                      </span>
                      <span className="text-xs font-mono text-teal-800 whitespace-nowrap">
                        {formatMoney(currentUser.walletBalance, currency)} · No fee
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                      {walletEval.canPayFullyWithWallet
                        ? `Pay this wholesale order in full using your combined Affiliate, Referral, and Cashback wallet balance.`
                        : currentUser.walletBalance > 0
                          ? `Combined wallet balance is below the ${formatMoney(baseTotals.total, currency)} order total. Select a gateway below and apply your wallet balance.`
                          : 'No available wallet balance yet.'}
                    </p>
                    {payoutBalances && (
                      <WalletEarningsBreakdown
                        balances={payoutBalances}
                        currency={currency}
                      />
                    )}
                  </div>
                </label>

                {paymentMethod !== 'wallet' && currentUser.walletBalance > 0 && (
                  <label
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      useWalletBalance
                        ? 'border-teal-700 bg-teal-50/50'
                        : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={useWalletBalance}
                      onChange={(e) => setUseWalletBalance(e.target.checked)}
                      className="mt-0.5 accent-teal-800 cursor-pointer"
                    />
                    <div className="flex-1 text-xs">
                      <p className="font-semibold text-slate-900">
                        Apply wallet balance ({formatMoney(currentUser.walletBalance, currency)}) to this order
                      </p>
                      <p className="text-slate-600 mt-0.5">
                        {walletEval.canPayFullyWithWallet
                          ? 'Covers 100% of this order with zero payment fee.'
                          : `Deducts ${formatMoney(currentUser.walletBalance, currency)} from your wallet; pay the remaining balance via ${selectedGateway?.title ?? 'selected gateway'}.`}
                      </p>
                    </div>
                  </label>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              {enabledGateways.map((gw) => {
                const selected = paymentMethod === gw.id;
                return (
                  <label
                    key={gw.id}
                    className={`flex items-start gap-3 p-4 rounded-xl border transition-colors cursor-pointer ${
                      selected
                        ? 'border-teal-700 bg-teal-50/40'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <input
                      type="radio"
                      name="wholesale-payment-method"
                      value={gw.id}
                      checked={selected}
                      onChange={() => setPaymentMethod(gw.id)}
                      className="mt-1 accent-teal-800"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">{gw.title}</span>
                        {gw.fee > 0 ? (
                          <span className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            +{formatMoney(gw.fee, currency)}
                          </span>
                        ) : (
                          <span className="text-xs font-mono text-teal-800 whitespace-nowrap">
                            No fee
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {gw.description}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right: Sticky Wholesale Order Summary */}
        <aside
          aria-label="Wholesale order summary"
          className="xl:col-span-5 xl:sticky xl:top-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              Wholesale Items ({summary.totalUnits} units)
            </h2>
            <Link
              href="/account/wholesale"
              className="text-xs font-medium text-teal-800 hover:underline whitespace-nowrap"
            >
              Add more
            </Link>
          </div>

          <ul className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto pr-1">
            {summary.lines.map((line) => (
              <li key={line.lineKey} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                  <SafeImage
                    src={line.displayImage}
                    alt={line.product.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {line.product.title}
                  </p>
                  {line.variationLabel && (
                    <p className="text-[11px] text-teal-800 truncate">{line.variationLabel}</p>
                  )}
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="inline-flex items-center border border-slate-200 rounded-md">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${line.product.title}`}
                        onClick={() =>
                          updateWholesaleCartQty(
                            line.productId,
                            line.quantity - 1,
                            line.variationId
                          )
                        }
                        className="px-1.5 py-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2 text-xs font-mono tabular-nums font-medium text-slate-900">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${line.product.title}`}
                        disabled={line.quantity >= line.availableStock}
                        onClick={() =>
                          updateWholesaleCartQty(
                            line.productId,
                            Math.min(line.availableStock, line.quantity + 1),
                            line.variationId
                          )
                        }
                        className="px-1.5 py-0.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      × {formatMoney(line.wholesaleUnitPrice, currency)}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <p className="text-xs font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatMoney(line.lineTotal, currency)}
                  </p>
                  <button
                    type="button"
                    aria-label={`Remove ${line.product.title} from wholesale order`}
                    onClick={() => removeFromWholesaleCart(line.productId, line.variationId)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 inline" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Wholesale Subtotal</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatMoney(totals.subtotal, currency)}
              </span>
            </div>
            {summary.totalSavings > 0 && (
              <div className="flex justify-between text-teal-800">
                <span>Wholesale Savings vs Retail</span>
                <span className="font-mono tabular-nums font-medium">
                  -{formatMoney(summary.totalSavings, currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span className="font-mono tabular-nums text-slate-900">
                {totals.shipping === 0
                  ? totals.freeShippingReason === 'quantity'
                    ? `Free (Over ${state.settings.freeShippingMinQty} items)`
                    : 'Free'
                  : formatMoney(totals.shipping, currency)}
              </span>
            </div>
            {totals.tax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>VAT ({state.settings.vatRate}%)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(totals.tax, currency)}
                </span>
              </div>
            )}
            {totals.paymentFee > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Payment Fee</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(totals.paymentFee, currency)}
                </span>
              </div>
            )}

            <div className="pt-3 mt-1 border-t border-slate-200 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-slate-900">Order Total</span>
              <span className="font-mono tabular-nums text-xl font-semibold text-slate-900">
                {formatMoney(totals.total, currency)}
              </span>
            </div>
            {walletEval.walletApplied > 0 && (
              <>
                <div className="flex justify-between text-teal-800 font-medium">
                  <span>Wallet Balance Applied</span>
                  <span className="font-mono tabular-nums">
                    -{formatMoney(walletEval.walletApplied, currency)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 flex justify-between text-sm font-semibold text-slate-900">
                  <span>Remaining Due</span>
                  <span className="font-mono tabular-nums text-teal-900">
                    {formatMoney(walletEval.amountDue, currency)}
                  </span>
                </div>
              </>
            )}
          </div>

          {state.settings.cashbackEnabled && (
            <div
              className={`p-3 rounded-xl border text-xs ${
                cashbackPreview.eligible
                  ? 'bg-teal-50/70 border-teal-200 text-teal-950'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              {cashbackPreview.eligible ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Coins className="w-3.5 h-3.5 text-teal-800 shrink-0" />
                    Order #{cashbackPreview.orderSequence} Cashback
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-teal-800">
                    +{formatMoney(cashbackPreview.cashbackAmount, currency)}
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  1st purchase earns 0.00 MAD cashback.{' '}
                  {formatCashbackRuleLabel(state.settings, currency)} cashback unlocks from your 2nd
                  order.
                </p>
              )}
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            {walletEval.isFullWalletPayment ? (
              <>
                <Wallet className="w-4 h-4 shrink-0" />
                <span>Pay Wholesale Order with Wallet</span>
              </>
            ) : walletEval.walletApplied > 0 ? (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                <span>Place Wholesale Order ({formatMoney(walletEval.amountDue, currency)} due)</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                <span>Place Wholesale Order</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" />
            <span>Wholesale pricing verified · Min {minWholesaleQty} {minWholesaleQty === 1 ? 'unit' : 'units'} met</span>
          </p>
        </aside>
      </form>
    </div>
  );
}
