'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Minus,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import {
  buildEditableOrderItemFromProduct,
  computeEditedOrderPreviewTotals,
  suggestAutoShippingForEditedOrder,
  type EditOrderItemInput,
  type UpdateAdminOrderInput,
} from '@/lib/admin-order-edit';
import { formatMoney, roundMoney } from '@/lib/commission-engine';
import { formatVariationLabel, getProductType } from '@/lib/product-variants';
import type {
  CurrencyCode,
  Order,
  PaymentMethod,
  PaymentStatus,
  Product,
  StoreSettings,
} from '@/lib/types';

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'cod', label: 'Cash on Delivery (COD)' },
  { value: 'youcan_pay', label: 'YouCan Pay' },
  { value: 'wire', label: 'Bank Wire Transfer' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'wallet', label: 'Customer Wallet' },
];

const PAYMENT_STATUSES: { value: PaymentStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'awaiting_wire', label: 'Awaiting Wire' },
  { value: 'paid', label: 'Paid' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
];

interface AdminOrderEditorProps {
  order: Order;
  products: Product[];
  settings: StoreSettings;
  currency: CurrencyCode;
  onCancel: () => void;
  onSave: (input: UpdateAdminOrderInput) => { ok: boolean; error?: string };
}

export function AdminOrderEditor({
  order,
  products,
  settings,
  currency,
  onCancel,
  onSave,
}: AdminOrderEditorProps) {
  const [items, setItems] = useState<EditOrderItemInput[]>(() =>
    order.items.map((item) => ({
      productId: item.productId,
      variationId: item.variationId,
      variationLabel: item.variationLabel,
      title: item.title,
      sku: item.sku,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }))
  );

  const [orderType, setOrderType] = useState<'retail' | 'wholesale'>(
    order.orderType ?? 'retail'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(order.paymentMethod);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>(order.paymentStatus);
  const [discountInput, setDiscountInput] = useState<string>(String(order.discount));
  const [couponCode, setCouponCode] = useState<string>(order.couponCode ?? '');
  const [shippingInput, setShippingInput] = useState<string>(String(order.shipping));

  const [customerName, setCustomerName] = useState<string>(order.customerName);
  const [customerEmail, setCustomerEmail] = useState<string>(order.customerEmail);
  const [customerPhone, setCustomerPhone] = useState<string>(order.customerPhone);

  const [shipFullName, setShipFullName] = useState<string>(
    order.shippingAddress.fullName || order.customerName
  );
  const [shipPhone, setShipPhone] = useState<string>(
    order.shippingAddress.phone || order.customerPhone
  );
  const [shipLine1, setShipLine1] = useState<string>(order.shippingAddress.line1);
  const [shipCity, setShipCity] = useState<string>(order.shippingAddress.city);
  const [shipPostalCode, setShipPostalCode] = useState<string>(
    order.shippingAddress.postalCode
  );
  const [shipCountry, setShipCountry] = useState<string>(
    order.shippingAddress.country || 'Morocco'
  );
  const [editNote, setEditNote] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Add Product picker state
  const publishedProducts = useMemo(
    () => products.filter((p) => p.status !== 'draft'),
    [products]
  );
  const [productQuery, setProductQuery] = useState<string>('');
  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return publishedProducts;
    return publishedProducts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }, [publishedProducts, productQuery]);

  const [selectedProductId, setSelectedProductId] = useState<string>(
    () => publishedProducts[0]?.id ?? ''
  );
  const activeSelectedProductId = useMemo(() => {
    if (filteredProducts.some((p) => p.id === selectedProductId)) {
      return selectedProductId;
    }
    return filteredProducts[0]?.id ?? '';
  }, [filteredProducts, selectedProductId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === activeSelectedProductId) ?? null,
    [products, activeSelectedProductId]
  );

  const enabledVariations = useMemo(() => {
    if (!selectedProduct || getProductType(selectedProduct) !== 'variable') return [];
    return (selectedProduct.variations ?? []).filter((v) => v.enabled);
  }, [selectedProduct]);

  const [selectedVariationId, setSelectedVariationId] = useState<string>('');
  const activeVariationId = useMemo(() => {
    if (enabledVariations.length === 0) return '';
    if (enabledVariations.some((v) => v.id === selectedVariationId)) {
      return selectedVariationId;
    }
    return enabledVariations[0]?.id ?? '';
  }, [enabledVariations, selectedVariationId]);

  const [addQtyInput, setAddQtyInput] = useState<string>('1');

  const productById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const parsedDiscount = Math.max(0, Number.parseFloat(discountInput) || 0);
  const parsedShipping = Math.max(0, Number.parseFloat(shippingInput) || 0);

  const previewTotals = useMemo(
    () =>
      computeEditedOrderPreviewTotals({
        items,
        discount: parsedDiscount,
        shipping: parsedShipping,
        vatRate: settings.vatRate,
      }),
    [items, parsedDiscount, parsedShipping, settings.vatRate]
  );

  const totalDelta = roundMoney(previewTotals.total - order.total);

  const addItemPreview = useMemo(() => {
    if (!selectedProduct) return null;
    return buildEditableOrderItemFromProduct({
      product: selectedProduct,
      variationId: activeVariationId || undefined,
      quantity: Math.max(1, Math.floor(Number.parseInt(addQtyInput, 10) || 1)),
      orderType,
    });
  }, [selectedProduct, activeVariationId, addQtyInput, orderType]);

  const resolveLineImage = (item: EditOrderItemInput): string => {
    const prod = productById.get(item.productId);
    if (!prod) return '';
    if (item.variationId && prod.variations) {
      const matched = prod.variations.find((v) => v.id === item.variationId);
      if (matched?.image) return matched.image;
    }
    return prod.featuredImage || '';
  };

  const handleUpdateQty = (index: number, nextQty: number) => {
    const safeQty = Math.max(1, Math.floor(Number.isFinite(nextQty) ? nextQty : 1));
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, quantity: safeQty } : row))
    );
    setErrorMessage(null);
  };

  const handleUpdateUnitPrice = (index: number, rawValue: string) => {
    const parsed = Number.parseFloat(rawValue);
    const safePrice = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, unitPrice: safePrice } : row))
    );
    setErrorMessage(null);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, idx) => idx !== index));
    setErrorMessage(null);
  };

  const handleAddProduct = () => {
    if (!addItemPreview) return;
    setItems((prev) => {
      const existingIdx = prev.findIndex(
        (row) =>
          row.productId === addItemPreview.productId &&
          (row.variationId ?? '') === (addItemPreview.variationId ?? '')
      );
      if (existingIdx >= 0) {
        return prev.map((row, idx) =>
          idx === existingIdx
            ? { ...row, quantity: row.quantity + addItemPreview.quantity }
            : row
        );
      }
      return [...prev, addItemPreview];
    });
    setAddQtyInput('1');
    setErrorMessage(null);
  };

  const handleAutoShipping = () => {
    const suggested = suggestAutoShippingForEditedOrder({
      items,
      discount: parsedDiscount,
      settings,
    });
    setShippingInput(String(suggested));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const result = onSave({
      items,
      shipping: parsedShipping,
      discount: parsedDiscount,
      couponCode: couponCode.trim() || undefined,
      orderType,
      paymentMethod,
      paymentStatus,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress: {
        fullName: shipFullName,
        phone: shipPhone,
        line1: shipLine1,
        city: shipCity,
        postalCode: shipPostalCode,
        country: shipCountry,
      },
      editNote: editNote.trim() || undefined,
    });

    if (!result.ok) {
      setErrorMessage(result.error ?? 'Could not save order changes.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" data-testid="admin-order-editor-form">
      {/* Edit Mode Banner */}
      <div className="px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-amber-900 dark:text-amber-200">
          <p className="font-semibold">Editing Order {order.number}</p>
          <p className="text-amber-800/80 dark:text-amber-300/80 mt-0.5">
            Modify items, quantities, unit prices, shipping, discount, or customer details. Stock,
            per-product cashback, and referral commissions recalculate automatically on save.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            data-testid="admin-cancel-edit-btn"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
          <button
            type="submit"
            data-testid="admin-save-order-btn-top"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Save Changes
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          data-testid="edit-order-error"
          className="px-4 py-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Editable Order & Customer Information Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 pb-3 border-b border-slate-100 dark:border-slate-800">
          Edit Order & Customer Information
        </h2>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
          {/* General Column */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              General & Payment
            </p>
            <div>
              <label
                htmlFor="edit-order-type"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Order Type
              </label>
              <select
                id="edit-order-type"
                value={orderType}
                onChange={(e) => setOrderType(e.target.value as 'retail' | 'wholesale')}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                <option value="retail">Retail Order</option>
                <option value="wholesale">Wholesale Order</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="edit-payment-method"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Payment Method
              </label>
              <select
                id="edit-payment-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="edit-payment-status"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Payment Status
              </label>
              <select
                id="edit-payment-status"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                {PAYMENT_STATUSES.map((ps) => (
                  <option key={ps.value} value={ps.value}>
                    {ps.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Customer Column */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Customer Details
            </p>
            <div>
              <label
                htmlFor="edit-customer-name"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Customer Name
              </label>
              <input
                id="edit-customer-name"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label
                htmlFor="edit-customer-email"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Email
              </label>
              <input
                id="edit-customer-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label
                htmlFor="edit-customer-phone"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Phone
              </label>
              <input
                id="edit-customer-phone"
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          {/* Shipping Address Column */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Shipping Address
            </p>
            <div>
              <label
                htmlFor="edit-ship-fullname"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Recipient Name
              </label>
              <input
                id="edit-ship-fullname"
                type="text"
                value={shipFullName}
                onChange={(e) => setShipFullName(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label
                htmlFor="edit-ship-line1"
                className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Street Address
              </label>
              <input
                id="edit-ship-line1"
                type="text"
                required
                value={shipLine1}
                onChange={(e) => setShipLine1(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="edit-ship-city"
                  className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  City
                </label>
                <input
                  id="edit-ship-city"
                  type="text"
                  required
                  value={shipCity}
                  onChange={(e) => setShipCity(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-ship-postal"
                  className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Postal Code
                </label>
                <input
                  id="edit-ship-postal"
                  type="text"
                  value={shipPostalCode}
                  onChange={(e) => setShipPostalCode(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="edit-ship-country"
                  className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Country
                </label>
                <input
                  id="edit-ship-country"
                  type="text"
                  value={shipCountry}
                  onChange={(e) => setShipCountry(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-ship-phone"
                  className="block font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Delivery Phone
                </label>
                <input
                  id="edit-ship-phone"
                  type="text"
                  value={shipPhone}
                  onChange={(e) => setShipPhone(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editable Line Items, Add Product & Totals Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Edit Order Items ({previewTotals.totalUnits}{' '}
              {previewTotals.totalUnits === 1 ? 'unit' : 'units'})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust quantities, override unit prices (in MAD), remove items, or add products from
              your catalog.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 shrink-0">
            {items.length} {items.length === 1 ? 'line' : 'lines'}
          </span>
        </div>

        {/* Editable Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" data-testid="admin-order-edit-items-table">
            <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-3 px-6 font-medium">Product</th>
                <th className="py-3 px-3 font-medium text-right">Unit Price (MAD)</th>
                <th className="py-3 px-3 font-medium text-center">Quantity</th>
                <th className="py-3 px-4 font-medium text-right">Line Total</th>
                <th className="py-3 px-4 font-medium text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((line, idx) => {
                const lineTotal = roundMoney(line.unitPrice * line.quantity);
                const imgSrc = resolveLineImage(line);
                return (
                  <tr
                    key={`${line.productId}-${line.variationId ?? idx}`}
                    className="hover:bg-slate-50/40 dark:hover:bg-slate-800/20"
                  >
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0">
                          <SafeImage
                            src={imgSrc}
                            alt={line.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-xs sm:text-sm text-slate-900 dark:text-white line-clamp-2">
                            {line.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500">
                            <span className="font-mono">SKU: {line.sku}</span>
                            {line.variationLabel && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {line.variationLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-right">
                      <label className="sr-only" htmlFor={`edit-item-price-${idx}`}>
                        Unit price for {line.title}
                      </label>
                      <input
                        id={`edit-item-price-${idx}`}
                        data-testid={`edit-item-price-${idx}`}
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={(e) => handleUpdateUnitPrice(idx, e.target.value)}
                        className="w-28 px-2.5 py-1.5 text-right font-mono tabular-nums text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                      />
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="inline-flex items-center justify-center gap-1 mx-auto">
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(idx, line.quantity - 1)}
                          disabled={line.quantity <= 1}
                          aria-label={`Decrease quantity for ${line.title}`}
                          data-testid={`edit-item-qty-dec-${idx}`}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <label className="sr-only" htmlFor={`edit-item-qty-${idx}`}>
                          Quantity for {line.title}
                        </label>
                        <input
                          id={`edit-item-qty-${idx}`}
                          data-testid={`edit-item-qty-${idx}`}
                          type="number"
                          min="1"
                          step="1"
                          value={line.quantity}
                          onChange={(e) =>
                            handleUpdateQty(idx, Number.parseInt(e.target.value, 10) || 1)
                          }
                          className="w-16 px-2 py-1.5 text-center font-mono tabular-nums text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(idx, line.quantity + 1)}
                          aria-label={`Increase quantity for ${line.title}`}
                          data-testid={`edit-item-qty-inc-${idx}`}
                          className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMoney(lineTotal, currency)}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={items.length <= 1}
                        aria-label={`Remove ${line.title}`}
                        data-testid={`edit-item-remove-${idx}`}
                        className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add Product / Variation Panel */}
        <div
          data-testid="edit-order-add-product-panel"
          className="px-6 py-4 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 space-y-3"
        >
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Add Product to Order
          </p>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-3">
              <label
                htmlFor="edit-order-product-search"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Filter Catalog
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="edit-order-product-search"
                  data-testid="edit-order-product-search"
                  type="text"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search title or SKU..."
                  className="w-full pl-8 pr-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            <div className={enabledVariations.length > 0 ? 'md:col-span-4' : 'md:col-span-6'}>
              <label
                htmlFor="edit-order-product-select"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Select Product
              </label>
              <select
                id="edit-order-product-select"
                data-testid="edit-order-product-select"
                value={activeSelectedProductId}
                onChange={(e) => {
                  setSelectedProductId(e.target.value);
                  setSelectedVariationId('');
                }}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              >
                {filteredProducts.length === 0 ? (
                  <option value="">No matching products</option>
                ) : (
                  filteredProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.sku} · Stock: {p.stockQty})
                    </option>
                  ))
                )}
              </select>
            </div>

            {enabledVariations.length > 0 && (
              <div className="md:col-span-2">
                <label
                  htmlFor="edit-order-variation-select"
                  className="block text-[11px] font-medium text-slate-500 mb-1"
                >
                  Variation
                </label>
                <select
                  id="edit-order-variation-select"
                  data-testid="edit-order-variation-select"
                  value={activeVariationId}
                  onChange={(e) => setSelectedVariationId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                >
                  {enabledVariations.map((v) => (
                    <option key={v.id} value={v.id}>
                      {formatVariationLabel(v.attributes)} (Stock: {v.stockQty})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="md:col-span-1">
              <label
                htmlFor="edit-order-add-qty"
                className="block text-[11px] font-medium text-slate-500 mb-1"
              >
                Qty
              </label>
              <input
                id="edit-order-add-qty"
                data-testid="edit-order-add-qty"
                type="number"
                min="1"
                step="1"
                value={addQtyInput}
                onChange={(e) => setAddQtyInput(e.target.value)}
                className="w-full px-2.5 py-2 text-xs font-mono text-center border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleAddProduct}
                disabled={!addItemPreview}
                data-testid="edit-order-add-item-btn"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-teal-800 hover:bg-slate-800 dark:hover:bg-teal-900 disabled:opacity-40 rounded-md cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Product
              </button>
            </div>
          </div>

          {addItemPreview && (
            <p className="text-[11px] text-slate-500">
              Auto-filled {orderType === 'wholesale' ? 'wholesale' : 'retail'} unit price:{' '}
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {formatMoney(addItemPreview.unitPrice, currency)}
              </span>{' '}
              (editable after adding)
            </p>
          )}
        </div>

        {/* Editable Totals & Pricing Adjustments Footer */}
        <div className="px-6 py-5 bg-slate-50/50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Coupon & Edit Reason Note */}
            <div className="lg:col-span-6 space-y-3">
              <div>
                <label
                  htmlFor="edit-order-coupon-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Coupon Code (Optional)
                </label>
                <input
                  id="edit-order-coupon-input"
                  data-testid="edit-order-coupon-input"
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="e.g. WELCOME10"
                  className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-order-note-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
                >
                  Reason for Update / Audit Note (Optional)
                </label>
                <input
                  id="edit-order-note-input"
                  data-testid="edit-order-note-input"
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="e.g. Customer requested extra unit and VIP price adjustment"
                  className="w-full px-3 py-2 text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {/* Right: Editable Shipping, Discount & Live Total */}
            <div className="lg:col-span-6 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">
                  Items Subtotal ({previewTotals.totalUnits}{' '}
                  {previewTotals.totalUnits === 1 ? 'item' : 'items'})
                </span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
                  {formatMoney(previewTotals.subtotal, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="edit-order-discount-input"
                  className="text-slate-500 shrink-0"
                >
                  Discount (MAD)
                </label>
                <input
                  id="edit-order-discount-input"
                  data-testid="edit-order-discount-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-32 px-2.5 py-1.5 text-right font-mono tabular-nums text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="edit-order-shipping-input"
                  className="text-slate-500 shrink-0"
                >
                  Shipping Fee (MAD)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAutoShipping}
                    data-testid="edit-order-shipping-auto-btn"
                    title="Recalculate shipping using store rules"
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 rounded-md cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Auto
                  </button>
                  <input
                    id="edit-order-shipping-input"
                    data-testid="edit-order-shipping-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={shippingInput}
                    onChange={(e) => setShippingInput(e.target.value)}
                    className="w-32 px-2.5 py-1.5 text-right font-mono tabular-nums text-xs border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              {previewTotals.tax > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Tax ({settings.vatRate}%)</span>
                  <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatMoney(previewTotals.tax, currency)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline justify-between pt-3 border-t border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white">
                <span>Updated Order Total</span>
                <div className="text-right">
                  <span
                    data-testid="edit-order-live-total"
                    className="font-mono tabular-nums"
                  >
                    {formatMoney(previewTotals.total, currency)}
                  </span>
                  {totalDelta !== 0 && (
                    <p
                      className={`text-[11px] font-mono font-normal ${
                        totalDelta > 0
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {totalDelta > 0 ? '+' : ''}
                      {formatMoney(totalDelta, currency)} vs original
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={onCancel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-400 rounded-md cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="admin-save-order-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Order Changes
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </form>
  );
}
