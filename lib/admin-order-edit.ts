import {
  calculateOrderCashback,
  shouldCreditCashbackImmediately,
} from './cashback';
import {
  calculateOrderCommissions,
  calculateOrderTotals,
  formatMoney,
  getEffectiveProductPrice,
  roundMoney,
} from './commission-engine';
import { canCreateAdminOrder } from './admin-order';
import {
  formatVariationLabel,
  getEffectiveVariationPrice,
  getProductType,
  normalizeProductSummaryFields,
} from './product-variants';
import { getWholesaleUnitPrice } from './wholesale-pricing';
import type {
  Category,
  CommissionRecord,
  Order,
  OrderItem,
  PaymentMethod,
  PaymentStatus,
  Product,
  StoreSettings,
  User,
  WalletTransaction,
  MlmLevel,
} from './types';

export interface EditOrderItemInput {
  productId: string;
  variationId?: string;
  variationLabel?: string;
  title: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface UpdateAdminOrderInput {
  items: EditOrderItemInput[];
  shipping: number;
  discount: number;
  couponCode?: string;
  orderType?: 'retail' | 'wholesale';
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    city: string;
    postalCode: string;
    country: string;
  };
  editNote?: string;
}

export interface ApplyAdminOrderEditParams {
  actor: User | null;
  order: Order;
  input: UpdateAdminOrderInput;
  users: User[];
  products: Product[];
  categories?: Category[];
  commissions: CommissionRecord[];
  mlmLevels: MlmLevel[];
  settings: StoreSettings;
  nowIso?: string;
}

export type ApplyAdminOrderEditResult =
  | { ok: false; error: string }
  | {
      ok: true;
      order: Order;
      updatedProducts: Product[];
      updatedCommissions: CommissionRecord[];
      updatedUsers: User[];
      walletTransactions: WalletTransaction[];
    };

/**
 * Helper to create an editable line item draft when adding a product/variation in Admin Order Edit.
 */
export function buildEditableOrderItemFromProduct(params: {
  product: Product;
  variationId?: string;
  quantity?: number;
  orderType?: 'retail' | 'wholesale';
}): EditOrderItemInput {
  const { product, variationId, quantity = 1, orderType = 'retail' } = params;
  const variation =
    variationId && product.variations
      ? product.variations.find((v) => v.id === variationId) ?? null
      : null;

  const variationLabel = variation ? formatVariationLabel(variation.attributes) : undefined;
  const title = variationLabel ? `${product.title} (${variationLabel})` : product.title;
  const sku = variation?.sku || product.sku;

  let unitPrice = variation
    ? getEffectiveVariationPrice(variation)
    : getEffectiveProductPrice(product);
  if (orderType === 'wholesale') {
    const wsPrice = getWholesaleUnitPrice(product, variation?.id);
    if (wsPrice !== null) {
      unitPrice = wsPrice;
    }
  }

  return {
    productId: product.id,
    variationId: variation?.id,
    variationLabel,
    title,
    sku,
    quantity: Math.max(1, Math.floor(quantity)),
    unitPrice: roundMoney(Math.max(0, unitPrice)),
  };
}

/**
 * Computes live preview totals for an order being edited in the Admin Order Details screen.
 */
export function computeEditedOrderPreviewTotals(params: {
  items: Pick<EditOrderItemInput, 'quantity' | 'unitPrice'>[];
  discount: number;
  shipping: number;
  vatRate?: number;
}): {
  totalUnits: number;
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
} {
  const totalUnits = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.floor(Number(item.quantity) || 0)),
    0
  );
  const subtotal = roundMoney(
    params.items.reduce((sum, item) => {
      const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
      const price = Math.max(0, Number(item.unitPrice) || 0);
      return sum + roundMoney(qty * price);
    }, 0)
  );
  const safeDiscount = roundMoney(Math.min(Math.max(0, Number(params.discount) || 0), subtotal));
  const safeShipping = roundMoney(Math.max(0, Number(params.shipping) || 0));
  const taxable = Math.max(0, subtotal - safeDiscount);
  const safeVatRate = Math.max(0, Number(params.vatRate) || 0);
  const tax = safeVatRate > 0 ? roundMoney(taxable * (safeVatRate / 100)) : 0;
  const total = roundMoney(Math.max(0, taxable + safeShipping + tax));

  return {
    totalUnits,
    subtotal,
    discount: safeDiscount,
    shipping: safeShipping,
    tax,
    total,
  };
}

/**
 * Suggests the automatic shipping fee for edited order items using store shipping rules.
 */
export function suggestAutoShippingForEditedOrder(params: {
  items: Pick<EditOrderItemInput, 'quantity' | 'unitPrice'>[];
  discount: number;
  settings: Pick<
    StoreSettings,
    'flatShippingFee' | 'freeShippingThreshold' | 'freeShippingByQtyEnabled' | 'freeShippingMinQty'
  >;
}): number {
  const safeDiscount = Math.max(0, Number(params.discount) || 0);
  const res = calculateOrderTotals({
    items: params.items.map((item) => ({
      unitPrice: Math.max(0, Number(item.unitPrice) || 0),
      quantity: Math.max(0, Math.floor(Number(item.quantity) || 0)),
    })),
    coupon:
      safeDiscount > 0
        ? {
            code: 'MANUAL',
            type: 'fixed',
            value: safeDiscount,
            minOrderAmount: 0,
            active: true,
            expiresAt: '2099-12-31T00:00:00Z',
          }
        : null,
    flatShippingFee: params.settings.flatShippingFee,
    freeShippingThreshold: params.settings.freeShippingThreshold,
    freeShippingByQtyEnabled: params.settings.freeShippingByQtyEnabled,
    freeShippingMinQty: params.settings.freeShippingMinQty,
    vatRate: 0,
  });
  return res.shipping;
}

function lineStockKey(productId: string, variationId?: string): string {
  return `${productId}::${variationId ?? ''}`;
}

/**
 * Pure domain updater for editing an existing order in Admin Back Office:
 * - Updates line items (add/remove/qty/unitPrice), shipping, discount, payment, and customer/shipping address
 * - Reconciles product/variation stock deltas (restores reduced qty, checks & deducts increased qty)
 * - Recalculates per-item customer cashback and adjusts wallet balance delta if already credited
 * - Recalculates category-aware affiliate & referral upline commissions and reconciles approved wallet deltas
 * - Appends an audit trail entry to order.notes
 */
export function applyAdminOrderEdit(params: ApplyAdminOrderEditParams): ApplyAdminOrderEditResult {
  const {
    actor,
    order,
    input,
    users,
    products,
    categories = [],
    commissions,
    mlmLevels,
    settings,
    nowIso = new Date().toISOString(),
  } = params;

  if (!canCreateAdminOrder(actor)) {
    return { ok: false, error: 'Only Super Admin or Admin staff can edit orders.' };
  }

  if (!input.items || input.items.length === 0) {
    return { ok: false, error: 'An order must contain at least one product item.' };
  }

  const normalizedItems: OrderItem[] = [];
  for (const raw of input.items) {
    const qty = Math.floor(Number(raw.quantity));
    const unitPrice = roundMoney(Number(raw.unitPrice));
    if (!Number.isFinite(qty) || qty < 1) {
      return {
        ok: false,
        error: `Quantity for "${raw.title || raw.productId}" must be at least 1.`,
      };
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return {
        ok: false,
        error: `Unit price for "${raw.title || raw.productId}" cannot be negative.`,
      };
    }

    normalizedItems.push({
      productId: raw.productId,
      variationId: raw.variationId || undefined,
      variationLabel: raw.variationLabel?.trim() || undefined,
      title: raw.title.trim() || 'Product',
      sku: raw.sku.trim() || 'SKU',
      quantity: qty,
      unitPrice,
      total: roundMoney(unitPrice * qty),
    });
  }

  const customerName = input.customerName.trim();
  const customerEmail = input.customerEmail.trim();
  const customerPhone = input.customerPhone.trim();
  const line1 = input.shippingAddress.line1.trim();
  const city = input.shippingAddress.city.trim();

  if (!customerName) {
    return { ok: false, error: 'Customer name is required.' };
  }
  if (!line1 || !city) {
    return { ok: false, error: 'Shipping street address and city are required.' };
  }

  // Compute stock delta per (productId, variationId): positive => need more stock, negative => restore stock
  const oldQtyByKey = new Map<string, number>();
  for (const oldItem of order.items) {
    const key = lineStockKey(oldItem.productId, oldItem.variationId);
    oldQtyByKey.set(key, (oldQtyByKey.get(key) ?? 0) + oldItem.quantity);
  }

  const newQtyByKey = new Map<string, number>();
  for (const newItem of normalizedItems) {
    const key = lineStockKey(newItem.productId, newItem.variationId);
    newQtyByKey.set(key, (newQtyByKey.get(key) ?? 0) + newItem.quantity);
  }

  const allKeys = new Set([...oldQtyByKey.keys(), ...newQtyByKey.keys()]);
  const isInactiveOrder =
    order.status === 'cancelled' || order.status === 'refunded' || order.status === 'failed';

  // Validate stock increases on active orders
  if (!isInactiveOrder) {
    for (const key of allKeys) {
      const delta = (newQtyByKey.get(key) ?? 0) - (oldQtyByKey.get(key) ?? 0);
      if (delta <= 0) continue;
      const [productId, variationId] = key.split('::');
      const prod = products.find((p) => p.id === productId);
      if (!prod) continue;
      if (variationId && getProductType(prod) === 'variable' && (prod.variations?.length ?? 0) > 0) {
        const variation = prod.variations?.find((v) => v.id === variationId);
        if (variation && delta > variation.stockQty) {
          return {
            ok: false,
            error: `Cannot add ${delta} more unit(s) of "${prod.title}" (${formatVariationLabel(variation.attributes)}): only ${variation.stockQty} left in stock.`,
          };
        }
      } else if (delta > prod.stockQty) {
        return {
          ok: false,
          error: `Cannot add ${delta} more unit(s) of "${prod.title}": only ${prod.stockQty} left in stock.`,
        };
      }
    }
  }

  // Apply stock adjustments cleanly
  const updatedProducts = isInactiveOrder
    ? products
    : products.map((prod) => {
        const hasAnyKey = Array.from(allKeys).some((k) => k.startsWith(`${prod.id}::`));
        if (!hasAnyKey) return prod;

        if (getProductType(prod) === 'variable' && (prod.variations?.length ?? 0) > 0) {
          let changed = false;
          const nextVariations = (prod.variations ?? []).map((v) => {
            const key = lineStockKey(prod.id, v.id);
            const delta = (newQtyByKey.get(key) ?? 0) - (oldQtyByKey.get(key) ?? 0);
            if (delta === 0) return v;
            changed = true;
            return { ...v, stockQty: Math.max(0, v.stockQty - delta) };
          });
          return changed ? normalizeProductSummaryFields({ ...prod, variations: nextVariations }) : prod;
        }

        const totalDelta = Array.from(allKeys)
          .filter((k) => k.startsWith(`${prod.id}::`))
          .reduce((sum, k) => sum + ((newQtyByKey.get(k) ?? 0) - (oldQtyByKey.get(k) ?? 0)), 0);
        if (totalDelta === 0) return prod;
        return { ...prod, stockQty: Math.max(0, prod.stockQty - totalDelta) };
      });

  // Recalculate totals
  const totals = computeEditedOrderPreviewTotals({
    items: normalizedItems,
    discount: input.discount,
    shipping: input.shipping,
    vatRate: settings.vatRate,
  });

  const stamp = Date.parse(nowIso) || Date.now();
  let updatedUsers = users;
  const walletTransactions: WalletTransaction[] = [];

  // Recalculate per-item cashback cleanly
  const oldCashback = order.cashbackAmount ?? 0;
  let nextCashbackAmount = oldCashback;
  let nextCashbackStatus = order.cashbackStatus;
  let nextCashbackType = order.cashbackType;
  let nextCashbackRate = order.cashbackRateOrAmount;

  if (!isInactiveOrder && order.cashbackStatus !== 'reversed' && order.userId) {
    const priorCount = Math.max(0, (order.customerOrderSequence ?? 1) - 1);
    const effectiveCashbackSettings = {
      cashbackEnabled: settings.cashbackEnabled || oldCashback > 0,
      cashbackType: order.cashbackType ?? settings.cashbackType,
      cashbackValue: order.cashbackRateOrAmount ?? settings.cashbackValue,
    };
    const cbEval = calculateOrderCashback({
      subtotal: totals.subtotal,
      discount: totals.discount,
      items: normalizedItems,
      priorQualifyingOrderCount: priorCount,
      settings: effectiveCashbackSettings,
      hasAccount: true,
    });

    nextCashbackAmount = cbEval.eligible ? cbEval.cashbackAmount : 0;
    if (cbEval.eligible) {
      nextCashbackType = cbEval.cashbackType;
      nextCashbackRate = cbEval.rateOrAmount;
      nextCashbackStatus =
        order.cashbackStatus ??
        (shouldCreditCashbackImmediately(order.status) ? 'credited' : 'pending');
    } else if (oldCashback > 0) {
      nextCashbackAmount = 0;
    }

    // Reconcile wallet balance if cashback was already credited
    if (order.cashbackStatus === 'credited') {
      const cbDelta = roundMoney(nextCashbackAmount - oldCashback);
      if (cbDelta !== 0) {
        updatedUsers = updatedUsers.map((u) => {
          if (u.id !== order.userId) return u;
          const nextBal = roundMoney(Math.max(0, u.walletBalance + cbDelta));
          walletTransactions.push({
            id: `wt-cb-adj-${stamp}-${order.id}`,
            userId: u.id,
            type: cbDelta > 0 ? 'credit' : 'reversal',
            amount: cbDelta,
            description: `Cashback adjusted after order edit (${order.number})`,
            referenceId: order.id,
            balanceAfter: nextBal,
            createdAt: nowIso,
          });
          return { ...u, walletBalance: nextBal };
        });
      }
    }
  }

  const nextOrderType = input.orderType ?? order.orderType;
  const oldTotalUnits = order.items.reduce((sum, i) => sum + i.quantity, 0);

  const summaryParts = [
    `Order updated by ${actor!.name}`,
    `${normalizedItems.length} ${normalizedItems.length === 1 ? 'line' : 'lines'} (${totals.totalUnits} ${totals.totalUnits === 1 ? 'unit' : 'units'}${totals.totalUnits !== oldTotalUnits ? `, was ${oldTotalUnits}` : ''})`,
    `Total ${formatMoney(totals.total, 'MAD')}${totals.total !== order.total ? ` (was ${formatMoney(order.total, 'MAD')})` : ''}`,
  ];
  if (input.editNote?.trim()) {
    summaryParts.push(`Note: ${input.editNote.trim()}`);
  }

  const updatedOrder: Order = {
    ...order,
    orderType: nextOrderType,
    customerName,
    customerEmail: customerEmail || order.customerEmail,
    customerPhone,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
    couponCode: input.couponCode?.trim() || undefined,
    items: normalizedItems,
    subtotal: totals.subtotal,
    discount: totals.discount,
    shipping: totals.shipping,
    tax: totals.tax,
    total: totals.total,
    cashbackAmount: nextCashbackAmount,
    cashbackStatus: nextCashbackAmount > 0 ? nextCashbackStatus : order.cashbackStatus === 'reversed' ? 'reversed' : undefined,
    cashbackType: nextCashbackAmount > 0 ? nextCashbackType : undefined,
    cashbackRateOrAmount: nextCashbackAmount > 0 ? nextCashbackRate : undefined,
    shippingAddress: {
      fullName: input.shippingAddress.fullName.trim() || customerName,
      phone: input.shippingAddress.phone.trim() || customerPhone,
      line1,
      city,
      postalCode: input.shippingAddress.postalCode.trim(),
      country: input.shippingAddress.country.trim() || 'Morocco',
    },
    notes: [
      ...order.notes,
      {
        id: `note-edit-${stamp}`,
        author: actor!.name,
        text: `${summaryParts.join(' · ')}.`,
        createdAt: nowIso,
      },
    ],
  };

  // Recalculate commissions for active orders and reconcile approved wallet deltas
  let updatedCommissions = commissions;
  if (!isInactiveOrder) {
    const oldOrderComms = commissions.filter((c) => c.orderId === order.id);
    const otherComms = commissions.filter((c) => c.orderId !== order.id);
    const hadPaid = oldOrderComms.some((c) => c.status === 'paid');
    const isApprovedOrder = order.status === 'delivered' || order.status === 'completed';

    if (!hadPaid) {
      let recalculated = calculateOrderCommissions({
        order: updatedOrder,
        users: updatedUsers,
        products: updatedProducts,
        categories,
        mlmLevels,
        settings,
        createdAt: order.createdAt,
      });

      if (isApprovedOrder) {
        recalculated = recalculated.map((c) => ({
          ...c,
          status: 'approved' as const,
          approvedAt: nowIso,
        }));

        // Reconcile beneficiary wallet deltas between old approved commissions and new approved commissions
        const oldApprovedByBeneficiary = new Map<string, number>();
        for (const c of oldOrderComms) {
          if (c.status === 'approved') {
            oldApprovedByBeneficiary.set(
              c.beneficiaryId,
              roundMoney((oldApprovedByBeneficiary.get(c.beneficiaryId) ?? 0) + c.amount)
            );
          }
        }
        const newApprovedByBeneficiary = new Map<string, number>();
        for (const c of recalculated) {
          newApprovedByBeneficiary.set(
            c.beneficiaryId,
            roundMoney((newApprovedByBeneficiary.get(c.beneficiaryId) ?? 0) + c.amount)
          );
        }

        const beneficiaryIds = new Set([
          ...oldApprovedByBeneficiary.keys(),
          ...newApprovedByBeneficiary.keys(),
        ]);

        for (const benId of beneficiaryIds) {
          const delta = roundMoney(
            (newApprovedByBeneficiary.get(benId) ?? 0) -
              (oldApprovedByBeneficiary.get(benId) ?? 0)
          );
          if (delta === 0) continue;
          updatedUsers = updatedUsers.map((u) => {
            if (u.id !== benId) return u;
            const nextBal = roundMoney(Math.max(0, u.walletBalance + delta));
            walletTransactions.push({
              id: `wt-comm-adj-${stamp}-${benId}`,
              userId: u.id,
              type: delta > 0 ? 'credit' : 'reversal',
              amount: delta,
              description: `Commission adjusted after order edit (${order.number})`,
              referenceId: order.id,
              balanceAfter: nextBal,
              createdAt: nowIso,
            });
            return { ...u, walletBalance: nextBal };
          });
        }
      }

      updatedCommissions = [...recalculated, ...otherComms];
    }
  }

  return {
    ok: true,
    order: updatedOrder,
    updatedProducts,
    updatedCommissions,
    updatedUsers,
    walletTransactions,
  };
}
