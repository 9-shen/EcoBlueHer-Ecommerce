'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Coins, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { SafeImage } from '@/components/SafeImage';
import { WalletEarningsBreakdown } from '@/components/checkout/WalletEarningsBreakdown';
import {
  calculateOrderCashback,
  countCustomerQualifyingOrders,
  formatCashbackRuleLabel,
} from '@/lib/cashback';
import {
  calculateOrderTotals,
  formatMoney,
  getEffectiveProductPrice,
  roundMoney,
} from '@/lib/commission-engine';
import { calculateCustomerPayoutBalances } from '@/lib/payout-balances';
import { formatVariationLabel, getEffectiveVariationPrice } from '@/lib/product-variants';
import { useApp } from '@/lib/store';
import {
  calculateWalletCheckoutApplication,
  formatPaymentMethodLabel,
} from '@/lib/wallet-payment';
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

export default function CheckoutPage() {
  const { state, currentUser, cart, currency, attribution, placeOrder } = useApp();

  const enabledGateways = state.paymentGateways.filter((g) => g.enabled);

  const [customerNameDraft, setCustomerNameDraft] = useState<string | null>(null);
  const [customerEmailDraft, setCustomerEmailDraft] = useState<string | null>(null);
  const [customerPhoneDraft, setCustomerPhoneDraft] = useState<string | null>(null);
  const [cityDraft, setCityDraft] = useState<string | null>(null);
  const [line1Draft, setLine1Draft] = useState<string | null>(null);
  const [postalCodeDraft, setPostalCodeDraft] = useState<string | null>(null);

  const customerName = customerNameDraft ?? currentUser?.name ?? '';
  const customerEmail = customerEmailDraft ?? currentUser?.email ?? '';
  const customerPhone = customerPhoneDraft ?? currentUser?.phone ?? '';
  const city = cityDraft ?? currentUser?.addresses[0]?.city ?? 'Casablanca';
  const line1 = line1Draft ?? currentUser?.addresses[0]?.line1 ?? '';
  const postalCode = postalCodeDraft ?? currentUser?.addresses[0]?.postalCode ?? '20000';

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    enabledGateways[0]?.id ?? 'cod'
  );
  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponError, setCouponError] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const cartLines = useMemo(() => {
    return cart
      .map((ci) => {
        const product = state.products.find((p) => p.id === ci.productId);
        if (!product) return null;
        const variation = ci.variationId
          ? product.variations?.find((v) => v.id === ci.variationId)
          : undefined;
        const unitPrice = variation
          ? getEffectiveVariationPrice(variation)
          : getEffectiveProductPrice(product);
        const variationLabel =
          ci.variationLabel || (variation ? formatVariationLabel(variation.attributes) : undefined);
        return {
          ...ci,
          lineKey: `${ci.productId}::${ci.variationId ?? 'simple'}`,
          product,
          variationLabel,
          displayImage: variation?.image || product.featuredImage,
          unitPrice,
          lineTotal: unitPrice * ci.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, state.products]);

  const activeCoupon = useMemo(() => {
    if (!appliedCouponCode) return null;
    return (
      state.coupons.find(
        (c) => c.code.toUpperCase() === appliedCouponCode.toUpperCase() && c.active
      ) ?? null
    );
  }, [appliedCouponCode, state.coupons]);

  const selectedGateway = enabledGateways.find((g) => g.id === paymentMethod);

  const baseTotals = calculateOrderTotals({
    items: cartLines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity })),
    coupon: activeCoupon,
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
    items: cartLines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity })),
    coupon: activeCoupon,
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
    items: cartLines.map((l) => ({
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      total: l.unitPrice * l.quantity,
    })),
    priorQualifyingOrderCount: priorQualifyingOrders,
    settings: state.settings,
    hasAccount: Boolean(currentUser),
  });

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = state.coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!match) {
      setCouponError('Invalid or expired coupon code. Try WELCOME10.');
      setAppliedCouponCode(null);
      return;
    }
    if (totals.subtotal < match.minOrderAmount) {
      setCouponError(`Minimum subtotal of ${formatMoney(match.minOrderAmount, currency)} required.`);
      return;
    }
    setCouponError('');
    setAppliedCouponCode(match.code);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const result = placeOrder({
      customerName,
      customerEmail,
      customerPhone,
      city,
      country: 'Morocco',
      line1,
      postalCode,
      paymentMethod,
      useWalletBalance,
      couponCode: appliedCouponCode ?? undefined,
    });

    if (!result.ok || !result.order) {
      setFormError(result.error ?? 'Could not complete checkout.');
      return;
    }
    setConfirmedOrder(result.order);
  };

  if (confirmedOrder) {
    const generatedComms = state.commissions.filter((c) => c.orderId === confirmedOrder.id);
    const wireGateway = state.paymentGateways.find((g) => g.id === 'wire');

    return (
      <StorefrontShell>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
          <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10">
            <div className="flex items-center gap-3 text-teal-800">
              <CheckCircle2 className="w-7 h-7" />
              <span className="text-sm font-semibold">Order Confirmed</span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-medium text-slate-900">
              Order {confirmedOrder.number} Confirmed — Preparing Shipment
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              A confirmation receipt has been prepared for{' '}
              <span className="font-medium text-slate-900">{confirmedOrder.customerEmail}</span>.
            </p>

            {confirmedOrder.paymentMethod === 'wire' && wireGateway?.details && (
              <div className="mt-6 p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                <p className="font-semibold text-slate-900">Bank Wire Transfer Instructions</p>
                <p className="mt-1 font-mono text-xs text-slate-700">{wireGateway.details}</p>
                <p className="mt-1.5 text-xs text-slate-500">
                  Reference: <span className="font-mono font-semibold">{confirmedOrder.number}</span>
                </p>
              </div>
            )}

            <div className="mt-6 border-t border-slate-200 pt-6 space-y-3 text-sm">
              {confirmedOrder.items.map((item, idx) => (
                <div key={`${item.productId}-${item.variationId ?? idx}`} className="flex justify-between">
                  <span className="text-slate-700">
                    {item.title} × {item.quantity}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatMoney(item.total, currency)}
                  </span>
                </div>
              ))}
              <div className="pt-3 border-t border-slate-100 flex justify-between font-semibold text-base">
                <span>Order Total</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatMoney(confirmedOrder.total, currency)}
                </span>
              </div>
              {(confirmedOrder.walletAmountUsed ?? 0) > 0 && (
                <div
                  data-testid="confirmed-wallet-payment"
                  className="pt-2 border-t border-slate-100 space-y-1.5 text-xs"
                >
                  <div className="flex justify-between text-teal-800 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 shrink-0" />
                      Paid from Wallet Balance
                    </span>
                    <span className="font-mono tabular-nums">
                      -{formatMoney(confirmedOrder.walletAmountUsed!, currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Remaining via {formatPaymentMethodLabel(confirmedOrder.paymentMethod)}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatMoney(
                        Math.max(0, roundMoney(confirmedOrder.total - confirmedOrder.walletAmountUsed!)),
                        currency
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {state.settings.cashbackEnabled && (
              <div
                data-testid="confirmed-cashback-banner"
                className={`mt-5 p-4 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  (confirmedOrder.cashbackAmount ?? 0) > 0
                    ? 'bg-teal-50/70 border-teal-200 text-teal-950'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-teal-800 shrink-0" />
                  {(confirmedOrder.cashbackAmount ?? 0) > 0 ? (
                    <span>
                      <strong>
                        Cashback {confirmedOrder.cashbackStatus === 'credited' ? 'Credited to Wallet' : 'Pending Confirmation'}
                      </strong>{' '}
                      (Order #{confirmedOrder.customerOrderSequence ?? 2} ·{' '}
                      {confirmedOrder.cashbackType === 'fixed'
                        ? `${formatMoney(confirmedOrder.cashbackRateOrAmount ?? 0, currency)} fixed`
                        : `${confirmedOrder.cashbackRateOrAmount ?? state.settings.cashbackValue}%`}
                      )
                    </span>
                  ) : confirmedOrder.customerOrderSequence === 1 ? (
                    <span>
                      <strong>First Purchase Complete</strong> — No cashback on order #1. You’ll
                      earn{' '}
                      <strong>{formatCashbackRuleLabel(state.settings, currency)}</strong> cashback
                      automatically starting from your 2nd order.
                    </span>
                  ) : (
                    <span>
                      Cashback requires a signed-in customer account to credit your wallet.
                    </span>
                  )}
                </div>
                {(confirmedOrder.cashbackAmount ?? 0) > 0 && (
                  <span className="font-mono tabular-nums text-sm font-semibold text-teal-800">
                    +{formatMoney(confirmedOrder.cashbackAmount!, currency)}
                  </span>
                )}
              </div>
            )}

            {generatedComms.length > 0 && (
              <div className="mt-6 pt-5 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-700">
                  Attribution & Commission Engine Log ({confirmedOrder.affiliateCode ? `Ref: ${confirmedOrder.affiliateCode}` : 'Referral Upline'})
                </p>
                <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                  {generatedComms.map((c) => (
                    <li key={c.id} className="flex justify-between font-mono tabular-nums">
                      <span>
                        {c.beneficiaryName} ({c.source === 'affiliate' ? 'Affiliate' : `Referral T${c.level}`})
                      </span>
                      <span className="text-teal-800 font-medium">
                        +{formatMoney(c.amount, currency)} ({c.status})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/account/orders"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
              >
                Track in Customer Portal
              </Link>
              <Link
                href="/admin/orders"
                className="px-5 py-2.5 text-sm font-medium text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-md"
              >
                Inspect in Admin Orders
              </Link>
              <Link
                href="/shop"
                className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </StorefrontShell>
    );
  }

  return (
    <StorefrontShell>
      <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-12">
        <h1 className="font-display text-3xl font-medium text-slate-900">Checkout</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Complete your shipping details and choose your preferred Moroccan or international payment method.
        </p>

        {cartLines.length === 0 ? (
          <div className="mt-10 bg-white border border-slate-200 rounded-xl p-12 text-center">
            <p className="text-base font-medium text-slate-900">Your bag is currently empty</p>
            <Link
              href="/shop"
              className="mt-5 inline-flex px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md"
            >
              Return to Shop
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left Form */}
            <div className="lg:col-span-7 space-y-8">
              {attribution && (
                <div className="p-4 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center justify-between">
                  <span>
                    Partner referral active: <strong className="font-mono">{attribution.code}</strong>
                  </span>
                  <span className="font-mono">
                    {state.settings.affiliateCookieDays}-day attribution
                  </span>
                </div>
              )}

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">1. Shipping & Contact</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="checkout-name" className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      id="checkout-name"
                      required
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerNameDraft(e.target.value)}
                      placeholder="Nadia Benali"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-medium text-slate-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="checkout-phone"
                      required
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhoneDraft(e.target.value)}
                      placeholder="+212 661 00 00 00"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-email" className="block text-xs font-medium text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    id="checkout-email"
                    required
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmailDraft(e.target.value)}
                    placeholder="client@example.ma"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="checkout-line1" className="block text-xs font-medium text-slate-700 mb-1">
                    Street Address *
                  </label>
                  <input
                    id="checkout-line1"
                    required
                    type="text"
                    value={line1}
                    onChange={(e) => setLine1Draft(e.target.value)}
                    placeholder="42 Boulevard d'Anfa, Apt 4"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="checkout-city" className="block text-xs font-medium text-slate-700 mb-1">
                      City *
                    </label>
                    <select
                      id="checkout-city"
                      value={city}
                      onChange={(e) => setCityDraft(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                    >
                      {MOROCCAN_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="checkout-postal" className="block text-xs font-medium text-slate-700 mb-1">
                      Postal Code
                    </label>
                    <input
                      id="checkout-postal"
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCodeDraft(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-white text-slate-900"
                    />
                  </div>
                </div>
              </section>

              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">2. Payment Method</h2>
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

                {/* Wallet Balance Payment Option & Partial Credit Toggle */}
                {currentUser ? (
                  <div className="space-y-2.5">
                    <label
                      data-testid="checkout-wallet-method"
                      className={`block p-4 rounded-lg border transition-colors ${
                        walletEval.canPayFullyWithWallet
                          ? paymentMethod === 'wallet'
                            ? 'border-teal-800 bg-teal-50/40 cursor-pointer'
                            : 'border-slate-200 hover:border-slate-300 cursor-pointer'
                          : 'border-slate-200 bg-slate-50/70 opacity-85 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="wallet"
                          disabled={!walletEval.canPayFullyWithWallet}
                          checked={paymentMethod === 'wallet'}
                          onChange={() => {
                            setPaymentMethod('wallet');
                            setUseWalletBalance(false);
                          }}
                          className="mt-1 text-teal-800"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                              <Wallet className="w-4 h-4 text-teal-800 shrink-0" />
                              Pay with Wallet Balance
                            </span>
                            <span className="text-xs font-mono tabular-nums text-teal-800 font-medium">
                              {formatMoney(currentUser.walletBalance, currency)} available · No fee
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            {walletEval.canPayFullyWithWallet
                              ? `Covers 100% of this order instantly using your combined Affiliate, Referral, and Cashback earnings. Remaining wallet balance after purchase: ${formatMoney(
                                  Math.max(0, roundMoney(currentUser.walletBalance - baseTotals.total)),
                                  currency
                                )}.`
                              : currentUser.walletBalance > 0
                                ? `Your combined wallet balance (${formatMoney(
                                    currentUser.walletBalance,
                                    currency
                                  )}) is below the ${formatMoney(
                                    baseTotals.total,
                                    currency
                                  )} order total. Choose a payment method below and check "Apply Wallet Balance" to pay the rest.`
                                : 'Your wallet balance is currently 0.00 MAD. Earn cashback, affiliate, or referral rewards to shop with your wallet.'}
                          </p>
                          {payoutBalances && (
                            <WalletEarningsBreakdown
                              balances={payoutBalances}
                              currency={currency}
                            />
                          )}
                        </div>
                      </div>
                    </label>

                    {paymentMethod !== 'wallet' && currentUser.walletBalance > 0 && (
                      <label
                        data-testid="checkout-use-wallet-toggle"
                        className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
                          useWalletBalance
                            ? 'border-teal-700 bg-teal-50/50'
                            : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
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
                            Apply available wallet balance ({formatMoney(currentUser.walletBalance, currency)}) to this order
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {walletEval.canPayFullyWithWallet
                              ? `Covers the full ${formatMoney(baseTotals.total, currency)} order total with zero gateway fees.`
                              : `Deducts ${formatMoney(
                                  currentUser.walletBalance,
                                  currency
                                )} from your wallet; pay the remaining ${formatMoney(
                                  Math.max(
                                    0,
                                    roundMoney(
                                      baseTotals.total +
                                        (selectedGateway?.fee ?? 0) -
                                        currentUser.walletBalance
                                    )
                                  ),
                                  currency
                                )} via ${selectedGateway?.title ?? 'selected method'}.`}
                          </p>
                        </div>
                      </label>
                    )}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>
                      <Link href="/login" className="font-semibold text-teal-800 hover:underline">
                        Sign in
                      </Link>{' '}
                      to pay for your order using your ecoblueher Wallet Balance.
                    </span>
                  </div>
                )}

                <div className="space-y-3">
                  {enabledGateways.map((gw) => (
                    <label
                      key={gw.id}
                      className={`block p-4 rounded-lg border cursor-pointer transition-colors ${
                        paymentMethod === gw.id
                          ? 'border-teal-800 bg-teal-50/40'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={gw.id}
                          checked={paymentMethod === gw.id}
                          onChange={() => setPaymentMethod(gw.id)}
                          className="mt-1 text-teal-800"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">{gw.title}</span>
                            {gw.fee > 0 && (
                              <span className="text-xs font-mono text-slate-500">
                                +{formatMoney(gw.fee, currency)} fee
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600">{gw.description}</p>
                          {gw.id === 'wire' && paymentMethod === 'wire' && gw.details && (
                            <p className="mt-2 p-2.5 bg-white border border-slate-200 rounded text-xs font-mono text-slate-700">
                              {gw.details}
                            </p>
                          )}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </section>

              {formError && (
                <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-4 py-3">
                  {formError}
                </p>
              )}
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 lg:sticky lg:top-24">
              <h2 className="text-base font-semibold text-slate-900">Order Summary</h2>

              <ul className="mt-4 divide-y divide-slate-100">
                {cartLines.map((line) => (
                  <li key={line.lineKey} className="py-3 flex items-center gap-3">
                    <div className="w-14 h-14 rounded-md overflow-hidden bg-slate-100 shrink-0">
                      <SafeImage
                        src={line.displayImage}
                        alt={line.product.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{line.product.title}</p>
                      {line.variationLabel && (
                        <p className="text-xs text-teal-800 truncate">{line.variationLabel}</p>
                      )}
                      <p className="text-xs text-slate-500 font-mono">Qty {line.quantity}</p>
                    </div>
                    <span className="text-sm font-mono tabular-nums font-medium text-slate-900">
                      {formatMoney(line.lineTotal, currency)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Coupon */}
              <div className="mt-5 pt-4 border-t border-slate-100">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Promo code (e.g. WELCOME10)"
                    aria-label="Coupon code"
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-md uppercase font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-4 py-2 text-xs font-medium text-slate-800 border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {couponError && <p className="mt-1.5 text-xs text-red-600">{couponError}</p>}
                {appliedCouponCode && (
                  <p className="mt-1.5 text-xs text-teal-800 font-medium">
                    Coupon {appliedCouponCode} applied.
                  </p>
                )}
              </div>

              <dl className="mt-5 pt-4 border-t border-slate-100 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Subtotal</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {formatMoney(totals.subtotal, currency)}
                  </dd>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-teal-800">
                    <dt>Discount ({appliedCouponCode})</dt>
                    <dd className="font-mono tabular-nums">-{formatMoney(totals.discount, currency)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-slate-600">Shipping</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {totals.shipping === 0
                      ? totals.freeShippingReason === 'quantity'
                        ? `Free (Over ${state.settings.freeShippingMinQty} items)`
                        : 'Free'
                      : formatMoney(totals.shipping, currency)}
                  </dd>
                </div>
                {totals.tax > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-600">VAT ({state.settings.vatRate}%)</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {formatMoney(totals.tax, currency)}
                    </dd>
                  </div>
                )}
                {totals.paymentFee > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-slate-600">COD Handling Fee</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {formatMoney(totals.paymentFee, currency)}
                    </dd>
                  </div>
                )}
                <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-semibold">
                  <dt className="text-slate-900">Order Total</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {formatMoney(totals.total, currency)}
                  </dd>
                </div>
                {walletEval.walletApplied > 0 && (
                  <>
                    <div
                      data-testid="checkout-wallet-applied-row"
                      className="flex justify-between text-teal-800 font-medium"
                    >
                      <dt>Wallet Balance Applied</dt>
                      <dd className="font-mono tabular-nums">
                        -{formatMoney(walletEval.walletApplied, currency)}
                      </dd>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex justify-between text-sm font-semibold">
                      <dt className="text-slate-900">
                        {walletEval.isFullWalletPayment
                          ? 'Remaining Due'
                          : `Remaining Due (${selectedGateway?.title ?? 'Gateway'})`}
                      </dt>
                      <dd
                        data-testid="checkout-amount-due"
                        className="font-mono tabular-nums text-teal-900"
                      >
                        {formatMoney(walletEval.amountDue, currency)}
                      </dd>
                    </div>
                  </>
                )}
              </dl>

              {state.settings.cashbackEnabled && (
                <div
                  data-testid="checkout-cashback-notice"
                  className={`mt-4 p-3.5 rounded-lg border text-xs ${
                    cashbackPreview.eligible
                      ? 'bg-teal-50/70 border-teal-200 text-teal-950'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {cashbackPreview.eligible ? (
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <Coins className="w-4 h-4 text-teal-800 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-teal-950">
                            Cashback Reward (Order #{cashbackPreview.orderSequence})
                          </p>
                          <p className="text-[11px] text-teal-800 mt-0.5">
                            {cashbackPreview.cashbackType === 'percentage'
                              ? `${cashbackPreview.rateOrAmount}% per product item (${cashbackPreview.itemCount} items) credited to your wallet`
                              : `${formatMoney(cashbackPreview.rateOrAmount, currency)} / item × ${cashbackPreview.itemCount} items credited to your wallet`}
                          </p>
                        </div>
                      </div>
                      <span
                        data-testid="checkout-cashback-amount"
                        className="font-mono tabular-nums text-sm font-semibold text-teal-800 whitespace-nowrap"
                      >
                        +{formatMoney(cashbackPreview.cashbackAmount, currency)}
                      </span>
                    </div>
                  ) : cashbackPreview.reason === 'first_order' ? (
                    <div className="flex items-start gap-2">
                      <Coins className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium text-slate-800">
                          1st Purchase — 0.00 MAD Cashback
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Cashback ({formatCashbackRuleLabel(state.settings, currency)}) unlocks
                          automatically from your 2nd order onward.
                        </p>
                      </div>
                    </div>
                  ) : cashbackPreview.reason === 'guest_account_required' ? (
                    <div className="flex items-start gap-2">
                      <Coins className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-slate-600">
                        <Link href="/login" className="font-semibold text-teal-800 hover:underline">
                          Sign in
                        </Link>{' '}
                        to earn <strong>{formatCashbackRuleLabel(state.settings, currency)}</strong>{' '}
                        wallet cashback starting from your 2nd order.
                      </p>
                    </div>
                  ) : null}
                </div>
              )}

              <button
                type="submit"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md transition-colors cursor-pointer"
              >
                {walletEval.isFullWalletPayment ? (
                  <>
                    <Wallet className="w-4 h-4" />
                    Pay with Wallet ({formatMoney(walletEval.walletApplied, currency)})
                  </>
                ) : walletEval.walletApplied > 0 ? (
                  <>
                    <Lock className="w-4 h-4" />
                    Place Order ({formatMoney(walletEval.amountDue, currency)} due)
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Place Order ({formatMoney(totals.total, currency)})
                  </>
                )}
              </button>

              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
                Verified checkout · Automatic ledger attribution
              </p>
            </aside>
          </form>
        )}
      </div>
    </StorefrontShell>
  );
}
