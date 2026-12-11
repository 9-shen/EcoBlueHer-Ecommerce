'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import {
  searchClients,
  searchOrderableProducts,
  type AdminOrderLineInput,
} from '@/lib/admin-order';
import {
  calculateOrderCommissions,
  calculateOrderTotals,
  formatMoney,
  getEffectiveProductPrice,
  resolveSponsorChain,
  roundMoney,
} from '@/lib/commission-engine';
import { useApp } from '@/lib/store';
import type { Order, OrderItem, OrderStatus, PaymentMethod, User } from '@/lib/types';

const INITIAL_STATUS_OPTIONS: { value: OrderStatus; label: string }[] = [
  { value: 'processing', label: 'Processing' },
  { value: 'pending_payment', label: 'Pending Payment' },
  { value: 'awaiting_wire', label: 'Awaiting Wire' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered (Approve Commissions)' },
  { value: 'completed', label: 'Completed (Approve Commissions)' },
];

export function AdminOrderForm({ initialClientId }: { initialClientId?: string }) {
  const router = useRouter();
  const { state, currency, createAdminOrder } = useApp();

  const preselectedClient = useMemo(
    () => (initialClientId ? state.users.find((u) => u.id === initialClientId) ?? null : null),
    [initialClientId, state.users]
  );

  // Client assignment state
  const [selectedClientId, setSelectedClientId] = useState<string>(() => preselectedClient?.id ?? '');
  const [clientMenuOpen, setClientMenuOpen] = useState(false);
  const [clientQuery, setClientQuery] = useState('');
  const [clientLimit, setClientLimit] = useState(8);
  const clientBoxRef = useRef<HTMLDivElement>(null);

  // Product picker state
  const [lines, setLines] = useState<AdminOrderLineInput[]>([]);
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [productLimit, setProductLimit] = useState(8);
  const productBoxRef = useRef<HTMLDivElement>(null);

  // Shipping & fulfillment state
  const [fullName, setFullName] = useState(
    () => preselectedClient?.addresses[0]?.fullName || preselectedClient?.name || ''
  );
  const [phone, setPhone] = useState(
    () => preselectedClient?.addresses[0]?.phone || preselectedClient?.phone || ''
  );
  const [line1, setLine1] = useState(() => preselectedClient?.addresses[0]?.line1 || '');
  const [city, setCity] = useState(() => preselectedClient?.addresses[0]?.city || '');
  const [postalCode, setPostalCode] = useState(
    () => preselectedClient?.addresses[0]?.postalCode || '20000'
  );
  const [country, setCountry] = useState(
    () => preselectedClient?.addresses[0]?.country || 'Morocco'
  );

  const enabledGateways = useMemo(
    () => state.paymentGateways.filter((g) => g.enabled),
    [state.paymentGateways]
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    () => enabledGateways[0]?.id ?? 'cod'
  );
  const [status, setStatus] = useState<OrderStatus>('processing');
  const [statusManuallyChanged, setStatusManuallyChanged] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [affiliateId, setAffiliateId] = useState('');
  const [shippingOverrideInput, setShippingOverrideInput] = useState('');
  const [adminNote, setAdminNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (clientBoxRef.current && !clientBoxRef.current.contains(target)) {
        setClientMenuOpen(false);
      }
      if (productBoxRef.current && !productBoxRef.current.contains(target)) {
        setProductMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selectedClient = useMemo(
    () => state.users.find((u) => u.id === selectedClientId) ?? null,
    [state.users, selectedClientId]
  );

  const clientResults = useMemo(
    () => searchClients(state.users, clientQuery, clientLimit),
    [state.users, clientQuery, clientLimit]
  );

  const productResults = useMemo(
    () => searchOrderableProducts(state.products, productQuery, productLimit),
    [state.products, productQuery, productLimit]
  );

  const approvedAffiliates = useMemo(
    () => state.users.filter((u) => u.affiliateStatus === 'approved' && u.status === 'active'),
    [state.users]
  );

  const activeCoupons = useMemo(
    () => state.coupons.filter((c) => c.active),
    [state.coupons]
  );

  const handleSelectClient = (client: User) => {
    setSelectedClientId(client.id);
    setClientMenuOpen(false);
    setClientQuery('');
    setFormError(null);

    const primaryAddr = client.addresses[0];
    setFullName(primaryAddr?.fullName || client.name);
    setPhone(primaryAddr?.phone || client.phone);
    setLine1(primaryAddr?.line1 || '');
    setCity(primaryAddr?.city || '');
    setPostalCode(primaryAddr?.postalCode || '20000');
    setCountry(primaryAddr?.country || 'Morocco');
  };

  const handleAddProduct = (productId: string) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod || prod.stockQty <= 0) return;
    setFormError(null);
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === productId);
      if (existing) {
        return prev.map((l) =>
          l.productId === productId
            ? { ...l, quantity: Math.min(prod.stockQty, l.quantity + 1) }
            : l
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
    setProductMenuOpen(false);
    setProductQuery('');
  };

  const handleUpdateQty = (productId: string, nextQty: number) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    const clamped = Math.max(1, Math.min(prod.stockQty, Math.floor(nextQty) || 1));
    setLines((prev) =>
      prev.map((l) => (l.productId === productId ? { ...l, quantity: clamped } : l))
    );
  };

  const handleRemoveLine = (productId: string) => {
    setLines((prev) => prev.filter((l) => l.productId !== productId));
  };

  const handlePaymentMethodChange = (nextMethod: PaymentMethod) => {
    setPaymentMethod(nextMethod);
    if (!statusManuallyChanged) {
      setStatus(nextMethod === 'wire' ? 'awaiting_wire' : 'processing');
    }
  };

  const orderItems: OrderItem[] = useMemo(() => {
    return lines
      .map((line) => {
        const prod = state.products.find((p) => p.id === line.productId);
        if (!prod) return null;
        const unitPrice = getEffectiveProductPrice(prod);
        return {
          productId: prod.id,
          title: prod.title,
          sku: prod.sku,
          quantity: line.quantity,
          unitPrice,
          total: roundMoney(unitPrice * line.quantity),
        };
      })
      .filter((x): x is OrderItem => x !== null);
  }, [lines, state.products]);

  const activeCoupon = useMemo(
    () => activeCoupons.find((c) => c.code === couponCode) ?? null,
    [activeCoupons, couponCode]
  );

  const selectedGateway = useMemo(
    () => state.paymentGateways.find((g) => g.id === paymentMethod) ?? null,
    [state.paymentGateways, paymentMethod]
  );

  const parsedShippingOverride = useMemo(() => {
    const trimmed = shippingOverrideInput.trim();
    if (trimmed === '') return null;
    const val = Number(trimmed);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }, [shippingOverrideInput]);

  const totals = useMemo(() => {
    if (orderItems.length === 0) {
      return {
        subtotal: 0,
        discount: 0,
        shipping: 0,
        tax: 0,
        paymentFee: 0,
        total: 0,
        totalQuantity: 0,
        freeShippingReason: null as 'quantity' | 'amount' | null,
      };
    }
    return calculateOrderTotals({
      items: orderItems,
      coupon: activeCoupon,
      flatShippingFee: state.settings.flatShippingFee,
      freeShippingThreshold: state.settings.freeShippingThreshold,
      freeShippingByQtyEnabled: state.settings.freeShippingByQtyEnabled,
      freeShippingMinQty: state.settings.freeShippingMinQty,
      shippingOverride: parsedShippingOverride,
      vatRate: state.settings.vatRate,
      paymentFee: selectedGateway?.fee ?? 0,
    });
  }, [orderItems, activeCoupon, state.settings, selectedGateway, parsedShippingOverride]);

  const sponsorChainPreview = useMemo(() => {
    if (!selectedClient) return [];
    const maxDepth = Math.max(3, ...state.mlmLevels.map((l) => l.level));
    return resolveSponsorChain(selectedClient.id, state.users, maxDepth);
  }, [selectedClient, state.mlmLevels, state.users]);

  const commissionPreview = useMemo(() => {
    if (!selectedClient || orderItems.length === 0) return [];
    const aff = affiliateId
      ? state.users.find((u) => u.id === affiliateId && u.affiliateStatus === 'approved') ?? null
      : null;
    const previewOrder: Order = {
      id: 'preview',
      number: 'PREVIEW',
      userId: selectedClient.id,
      customerName: selectedClient.name,
      customerEmail: selectedClient.email,
      customerPhone: phone || selectedClient.phone,
      status,
      subtotal: totals.subtotal,
      discount: totals.discount,
      couponCode: activeCoupon?.code,
      shipping: totals.shipping,
      tax: totals.tax,
      total: totals.total,
      currency: 'MAD',
      paymentMethod,
      paymentStatus: 'pending',
      affiliateId: aff?.id ?? null,
      affiliateCode: aff?.referralCode ?? null,
      sponsorChainSnapshot: sponsorChainPreview,
      shippingAddress: {
        fullName: fullName || selectedClient.name,
        phone: phone || selectedClient.phone,
        city: city || 'Casablanca',
        country: country || 'Morocco',
        line1: line1 || 'TBD',
        postalCode: postalCode || '20000',
      },
      items: orderItems,
      notes: [],
      createdAt: '2026-12-01T00:00:00.000Z',
    };
    return calculateOrderCommissions({
      order: previewOrder,
      users: state.users,
      products: state.products,
      categories: state.categories,
      mlmLevels: state.mlmLevels,
      settings: state.settings,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  }, [
    selectedClient,
    orderItems,
    affiliateId,
    state.users,
    state.products,
    state.categories,
    state.mlmLevels,
    state.settings,
    phone,
    status,
    totals,
    activeCoupon,
    paymentMethod,
    sponsorChainPreview,
    fullName,
    city,
    country,
    line1,
    postalCode,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const res = createAdminOrder({
      clientId: selectedClientId,
      items: lines,
      paymentMethod,
      status,
      couponCode: couponCode || undefined,
      affiliateId: affiliateId || null,
      customerPhone: phone,
      shippingAddress: {
        fullName,
        phone,
        city,
        country,
        line1,
        postalCode,
      },
      shippingOverride: parsedShippingOverride,
      adminNote,
    });

    if (!res.ok) {
      setFormError(res.error ?? 'Could not create order.');
      return;
    }

    router.push('/admin/orders');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Orders
          </Link>
          <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-100">
            Create & Assign Order
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Build a manual order on behalf of a client with live stock deduction, totals, and
            Affiliate & Referral commission attribution.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            href="/admin/orders"
            className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md"
          >
            Cancel
          </Link>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            Create & Assign Order
          </button>
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs font-medium text-red-800 dark:text-red-300"
        >
          {formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Form Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Assign to Client */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  1. Assign Client & Shipping Details
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a registered client account. Their saved address and referral sponsor chain load
                  automatically.
                </p>
              </div>
              {selectedClient && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedClientId('');
                    setFullName('');
                    setPhone('');
                    setLine1('');
                    setCity('');
                  }}
                  className="text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Clear client
                </button>
              )}
            </div>

            {/* Searchable Client Dropdown */}
            <div ref={clientBoxRef} className="relative">
              <label
                htmlFor="order-client-select"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Client Account *
              </label>
              <button
                id="order-client-select"
                type="button"
                role="combobox"
                aria-expanded={clientMenuOpen}
                aria-controls="client-listbox"
                onClick={() => setClientMenuOpen((o) => !o)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm text-left border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer"
              >
                <span
                  className={
                    selectedClient
                      ? 'text-slate-900 dark:text-slate-100 font-medium truncate'
                      : 'text-slate-400 truncate'
                  }
                >
                  {selectedClient
                    ? `${selectedClient.name} · ${selectedClient.email}`
                    : 'Search and select a client...'}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {clientMenuOpen && (
                <div className="absolute z-30 mt-1.5 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md shadow-lg overflow-hidden">
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={clientQuery}
                        onChange={(e) => {
                          setClientQuery(e.target.value);
                          setClientLimit(8);
                        }}
                        placeholder="Search client by name, email, or referral code..."
                        className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-700"
                      />
                      {clientQuery && (
                        <button
                          type="button"
                          onClick={() => setClientQuery('')}
                          aria-label="Clear client search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <ul
                    id="client-listbox"
                    role="listbox"
                    className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
                  >
                    {clientResults.items.length === 0 ? (
                      <li className="px-3 py-4 text-xs text-slate-500 text-center">
                        No matching clients found.
                      </li>
                    ) : (
                      clientResults.items.map((client) => {
                        const isSelected = client.id === selectedClientId;
                        return (
                          <li key={client.id} role="option" aria-selected={isSelected}>
                            <button
                              type="button"
                              onClick={() => handleSelectClient(client)}
                              className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer ${
                                isSelected ? 'bg-teal-50/70 dark:bg-teal-950/40' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                  {client.name}
                                </p>
                                <p className="text-xs text-slate-500 truncate">
                                  {client.email} · {client.phone}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-[11px] text-slate-500">
                                  {client.referralCode}
                                </span>
                                {isSelected && <Check className="w-4 h-4 text-teal-700" />}
                              </div>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>

                  {clientResults.hasMore && (
                    <div className="p-2 border-t border-slate-100 dark:border-slate-800 text-center">
                      <button
                        type="button"
                        onClick={() => setClientLimit((n) => n + 8)}
                        className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        Load more clients ({clientResults.totalMatches - clientResults.items.length}{' '}
                        remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {selectedClient && (
              <div className="p-3.5 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 text-teal-800 dark:text-teal-400 shrink-0" />
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      Assigned to {selectedClient.name} ({selectedClient.email})
                    </p>
                    <p className="text-slate-500">
                      Wallet: {formatMoney(selectedClient.walletBalance, currency)} ·{' '}
                      {sponsorChainPreview.length > 0
                        ? `Referral Upline: ${sponsorChainPreview.length} active tier${
                            sponsorChainPreview.length === 1 ? '' : 's'
                          }`
                        : 'Direct client (no referral upline)'}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-slate-600 dark:text-slate-300">
                  {selectedClient.referralCode}
                </span>
              </div>
            )}

            {/* Shipping Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label
                  htmlFor="order-ship-name"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Recipient Full Name *
                </label>
                <input
                  id="order-ship-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nadia Benali"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="order-ship-phone"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Contact Phone *
                </label>
                <input
                  id="order-ship-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+212 661 00 00 00"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="order-ship-line1"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Street Address *
                </label>
                <input
                  id="order-ship-line1"
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="18 Avenue Mohammed VI, Souissi"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="order-ship-city"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  City *
                </label>
                <input
                  id="order-ship-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Casablanca"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="order-ship-postal"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Postal Code
                  </label>
                  <input
                    id="order-ship-postal"
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label
                    htmlFor="order-ship-country"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Country
                  </label>
                  <input
                    id="order-ship-country"
                    type="text"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 2. Products / Line Items */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                2. Order Products
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Search catalog items by title or SKU and adjust quantities. Available inventory is
                enforced automatically.
              </p>
            </div>

            <div ref={productBoxRef} className="relative">
              <label
                htmlFor="order-product-picker"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Add Product to Order
              </label>
              <button
                id="order-product-picker"
                type="button"
                role="combobox"
                aria-expanded={productMenuOpen}
                aria-controls="product-picker-listbox"
                onClick={() => setProductMenuOpen((o) => !o)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm text-left border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-600 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-slate-500">
                  <Plus className="w-4 h-4 text-teal-800 dark:text-teal-400" />
                  Search and add a product...
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {productMenuOpen && (
                <div className="absolute z-30 mt-1.5 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md shadow-lg overflow-hidden">
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={productQuery}
                        onChange={(e) => {
                          setProductQuery(e.target.value);
                          setProductLimit(8);
                        }}
                        placeholder="Search products by name or SKU..."
                        className="w-full pl-8 pr-7 py-1.5 text-xs border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-950 focus:outline-none focus:border-teal-700"
                      />
                      {productQuery && (
                        <button
                          type="button"
                          onClick={() => setProductQuery('')}
                          aria-label="Clear product search"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <ul
                    id="product-picker-listbox"
                    role="listbox"
                    className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800"
                  >
                    {productResults.items.length === 0 ? (
                      <li className="px-3 py-4 text-xs text-slate-500 text-center">
                        No matching products found.
                      </li>
                    ) : (
                      productResults.items.map((prod) => {
                        const unitPrice = getEffectiveProductPrice(prod);
                        const outOfStock = prod.stockQty <= 0;
                        const alreadyAdded = lines.some((l) => l.productId === prod.id);
                        return (
                          <li key={prod.id} role="option" aria-selected={alreadyAdded}>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => handleAddProduct(prod.id)}
                              className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 ${
                                outOfStock
                                  ? 'opacity-50 cursor-not-allowed'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded overflow-hidden bg-slate-100 shrink-0">
                                  <SafeImage
                                    src={prod.featuredImage}
                                    alt={prod.title}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                                    {prod.title}
                                  </p>
                                  <p className="text-xs text-slate-500 font-mono">
                                    {prod.sku} ·{' '}
                                    {outOfStock ? 'Out of stock' : `${prod.stockQty} in stock`}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                                  {formatMoney(unitPrice, currency)}
                                </p>
                                {alreadyAdded && (
                                  <span className="text-[11px] text-teal-800 dark:text-teal-400">
                                    In order
                                  </span>
                                )}
                              </div>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>

                  {productResults.hasMore && (
                    <div className="p-2 border-t border-slate-100 dark:border-slate-800 text-center">
                      <button
                        type="button"
                        onClick={() => setProductLimit((n) => n + 8)}
                        className="text-xs font-medium text-teal-800 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        Load more products ({productResults.totalMatches - productResults.items.length}{' '}
                        remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {orderItems.length === 0 ? (
              <div className="py-8 px-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-md text-center">
                <Package className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  No products added yet
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Use the product picker above to add one or more items to this order.
                </p>
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {orderItems.map((item) => {
                    const prod = state.products.find((p) => p.id === item.productId);
                    const maxQty = prod?.stockQty ?? item.quantity;
                    return (
                      <li
                        key={item.productId}
                        className="p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {prod && (
                            <div className="w-11 h-11 rounded overflow-hidden bg-slate-100 shrink-0">
                              <SafeImage
                                src={prod.featuredImage}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-slate-500 font-mono">
                              {item.sku} · {formatMoney(item.unitPrice, currency)} each · {maxQty}{' '}
                              avail.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-md">
                            <button
                              type="button"
                              aria-label={`Decrease quantity for ${item.title}`}
                              onClick={() => handleUpdateQty(item.productId, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={maxQty}
                              value={item.quantity}
                              aria-label={`Quantity for ${item.title}`}
                              onChange={(e) =>
                                handleUpdateQty(item.productId, Number(e.target.value))
                              }
                              className="w-12 text-center text-xs font-mono tabular-nums py-1 bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={`Increase quantity for ${item.title}`}
                              onClick={() => handleUpdateQty(item.productId, item.quantity + 1)}
                              disabled={item.quantity >= maxQty}
                              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <p className="w-24 text-right font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-white">
                            {formatMoney(item.total, currency)}
                          </p>

                          <button
                            type="button"
                            onClick={() => handleRemoveLine(item.productId)}
                            aria-label={`Remove ${item.title}`}
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          {/* 3. Payment, Fulfillment & Attribution */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              3. Payment, Status & Attribution
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="order-payment-method"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Payment Method
                </label>
                <select
                  id="order-payment-method"
                  value={paymentMethod}
                  onChange={(e) => handlePaymentMethodChange(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  {enabledGateways.map((gw) => (
                    <option key={gw.id} value={gw.id}>
                      {gw.title}
                      {gw.fee > 0 ? ` (+${formatMoney(gw.fee, currency)})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="order-initial-status"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Initial Fulfillment Status
                </label>
                <select
                  id="order-initial-status"
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as OrderStatus);
                    setStatusManuallyChanged(true);
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  {INITIAL_STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="order-coupon"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Apply Coupon (Optional)
                </label>
                <select
                  id="order-coupon"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  <option value="">No Coupon</option>
                  {activeCoupons.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.type === 'percentage' ? `${c.value}% off` : `${c.value} MAD off`}{' '}
                      (min {c.minOrderAmount} MAD)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="order-affiliate"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Affiliate Attribution (Optional)
                </label>
                <select
                  id="order-affiliate"
                  value={affiliateId}
                  onChange={(e) => setAffiliateId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  <option value="">Direct (No Affiliate)</option>
                  {approvedAffiliates.map((aff) => (
                    <option key={aff.id} value={aff.id}>
                      {aff.name} ({aff.referralCode})
                      {aff.affiliateCommissionOverride
                        ? ` · ${aff.affiliateCommissionOverride}%`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="order-shipping-override"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Custom Shipping Price Override (MAD, Optional)
                </label>
                <input
                  id="order-shipping-override"
                  type="number"
                  min="0"
                  step="1"
                  value={shippingOverrideInput}
                  onChange={(e) => setShippingOverrideInput(e.target.value)}
                  placeholder={`Auto (${state.settings.flatShippingFee} MAD, free > ${state.settings.freeShippingMinQty} items)`}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Leave empty to apply automatic store shipping rules, or enter 0 for custom free shipping.
                </p>
              </div>
              <div>
                <label
                  htmlFor="order-admin-note"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Internal Fulfillment Note (Optional)
                </label>
                <textarea
                  id="order-admin-note"
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="e.g., VIP showroom order requested over WhatsApp concierge"
                  className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Sticky Summary Column */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Order Summary
            </h2>

            <div className="pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
              <p className="text-slate-500">Assigned Client</p>
              <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                {selectedClient ? selectedClient.name : 'Not selected yet'}
              </p>
              {selectedClient && <p className="text-slate-500">{selectedClient.email}</p>}
            </div>

            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">
                  Subtotal ({orderItems.reduce((s, i) => s + i.quantity, 0)} items)
                </dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatMoney(totals.subtotal, currency)}
                </dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex justify-between text-teal-800 dark:text-teal-400">
                  <dt>Discount ({activeCoupon?.code})</dt>
                  <dd className="font-mono tabular-nums">
                    -{formatMoney(totals.discount, currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-slate-500">Shipping</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {orderItems.length === 0
                    ? formatMoney(0, currency)
                    : totals.shipping === 0
                      ? totals.freeShippingReason === 'quantity'
                        ? `Free (Over ${state.settings.freeShippingMinQty} items)`
                        : 'Free'
                      : formatMoney(totals.shipping, currency)}
                </dd>
              </div>
              {totals.tax > 0 && (
                <div className="flex justify-between">
                  <dt className="text-slate-500">VAT ({state.settings.vatRate}%)</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(totals.tax, currency)}
                  </dd>
                </div>
              )}
              {totals.paymentFee > 0 && (
                <div className="flex justify-between">
                  <dt className="text-slate-500">Payment Fee</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatMoney(totals.paymentFee, currency)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-slate-200 dark:border-slate-800 text-sm font-semibold">
                <dt className="text-slate-900 dark:text-white">Total</dt>
                <dd
                  data-testid="admin-order-total"
                  className="font-mono tabular-nums text-slate-900 dark:text-white"
                >
                  {formatMoney(totals.total, currency)}
                </dd>
              </div>
            </dl>

            {/* Live Commission Preview */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Commission Preview
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {status === 'delivered' || status === 'completed'
                    ? 'Auto-Approved'
                    : 'Pending Approval'}
                </span>
              </div>
              {commissionPreview.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Select a client and products to preview Affiliate & Referral commissions.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {commissionPreview.map((c) => (
                    <li key={c.id} className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 truncate pr-2">
                        {c.beneficiaryName} ·{' '}
                        {c.source === 'affiliate' ? 'Affiliate' : `Referral T${c.level}`}
                      </span>
                      <span className="font-mono tabular-nums font-medium text-teal-800 dark:text-teal-400 shrink-0">
                        {formatMoney(c.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              Create & Assign Order
            </button>
          </div>
        </aside>
      </div>
    </form>
  );
}
