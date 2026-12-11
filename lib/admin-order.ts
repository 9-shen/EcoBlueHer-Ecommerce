import {
  calculateOrderCashback,
  countCustomerQualifyingOrders,
  shouldCreditCashbackImmediately,
} from './cashback';
import {
  calculateOrderCommissions,
  calculateOrderTotals,
  formatMoney,
  getEffectiveProductPrice,
  getMaxConfiguredMlmDepth,
  resolveSponsorChain,
  roundMoney,
} from './commission-engine';
import type {
  AffiliateLink,
  Category,
  CommissionRecord,
  Coupon,
  MlmLevel,
  Order,
  OrderItem,
  OrderStatus,
  PaymentGatewayConfig,
  PaymentMethod,
  PaymentStatus,
  Product,
  StoreSettings,
  User,
  WalletTransaction,
} from './types';

export interface AdminOrderLineInput {
  productId: string;
  quantity: number;
}

export interface CreateAdminOrderInput {
  clientId: string;
  items: AdminOrderLineInput[];
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  couponCode?: string;
  affiliateId?: string | null;
  customerPhone?: string;
  shippingAddress: {
    fullName: string;
    phone: string;
    city: string;
    country: string;
    line1: string;
    postalCode: string;
  };
  shippingOverride?: number | null;
  adminNote?: string;
}

export function canCreateAdminOrder(user: Pick<User, 'role'> | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'super_admin' || user.role === 'manager' || user.role === 'support';
}

export function searchClients(
  users: User[],
  query: string,
  limit = 10
): {
  items: User[];
  totalMatches: number;
  hasMore: boolean;
} {
  const clients = users.filter((u) => u.role === 'customer' && u.status === 'active');
  const q = query.trim().toLowerCase();
  const filtered = q
    ? clients.filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.toLowerCase().includes(q) ||
          u.referralCode.toLowerCase().includes(q)
      )
    : clients;
  const safeLimit = Math.max(1, limit);
  const items = filtered.slice(0, safeLimit);
  return {
    items,
    totalMatches: filtered.length,
    hasMore: filtered.length > items.length,
  };
}

export function searchOrderableProducts(
  products: Product[],
  query: string,
  limit = 10
): {
  items: Product[];
  totalMatches: number;
  hasMore: boolean;
} {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
      )
    : products;
  const safeLimit = Math.max(1, limit);
  const items = filtered.slice(0, safeLimit);
  return {
    items,
    totalMatches: filtered.length,
    hasMore: filtered.length > items.length,
  };
}

export function deriveInitialPaymentStatus(
  paymentMethod: PaymentMethod,
  orderStatus: OrderStatus
): PaymentStatus {
  if (orderStatus === 'delivered' || orderStatus === 'completed') return 'paid';
  if (orderStatus === 'refunded') return 'refunded';
  if (orderStatus === 'failed') return 'failed';
  if (orderStatus === 'awaiting_wire' || paymentMethod === 'wire') return 'awaiting_wire';
  if (orderStatus === 'pending_payment' || paymentMethod === 'cod') return 'pending';
  return 'paid';
}

export interface BuildAdminOrderParams {
  actor: User | null;
  input: CreateAdminOrderInput;
  users: User[];
  products: Product[];
  categories?: Category[];
  coupons: Coupon[];
  ordersCount: number;
  existingOrders?: Order[];
  mlmLevels: MlmLevel[];
  paymentGateways: PaymentGatewayConfig[];
  affiliateLinks: AffiliateLink[];
  settings: StoreSettings;
  nowIso?: string;
}

export type BuildAdminOrderResult =
  | { ok: false; error: string }
  | {
      ok: true;
      order: Order;
      commissions: CommissionRecord[];
      updatedProducts: Product[];
      updatedUsers: User[];
      updatedAffiliateLinks: AffiliateLink[];
      walletTransactions: WalletTransaction[];
    };

export function buildAdminAssignedOrder(params: BuildAdminOrderParams): BuildAdminOrderResult {
  const {
    actor,
    input,
    users,
    products,
    categories = [],
    coupons,
    ordersCount,
    existingOrders = [],
    mlmLevels,
    paymentGateways,
    affiliateLinks,
    settings,
    nowIso = new Date().toISOString(),
  } = params;

  if (!canCreateAdminOrder(actor)) {
    return { ok: false, error: 'Only Super Admin or Admin staff can create manual orders.' };
  }

  const client = users.find((u) => u.id === input.clientId);
  if (!client) {
    return { ok: false, error: 'Please select a valid client to assign this order to.' };
  }

  if (!input.items.length) {
    return { ok: false, error: 'Add at least one product to the order.' };
  }

  const lineMap = new Map<string, number>();
  for (const line of input.items) {
    const qty = Math.floor(line.quantity);
    if (qty <= 0) continue;
    lineMap.set(line.productId, (lineMap.get(line.productId) ?? 0) + qty);
  }

  if (lineMap.size === 0) {
    return { ok: false, error: 'Product quantities must be at least 1.' };
  }

  const orderItems: OrderItem[] = [];
  for (const [productId, quantity] of lineMap.entries()) {
    const prod = products.find((p) => p.id === productId);
    if (!prod) {
      return { ok: false, error: 'One of the selected products could not be found.' };
    }
    if (prod.stockQty <= 0) {
      return { ok: false, error: `"${prod.title}" is currently out of stock.` };
    }
    if (quantity > prod.stockQty) {
      return {
        ok: false,
        error: `Requested quantity (${quantity}) for "${prod.title}" exceeds available stock (${prod.stockQty}).`,
      };
    }
    const unitPrice = getEffectiveProductPrice(prod);
    orderItems.push({
      productId: prod.id,
      title: prod.title,
      sku: prod.sku,
      quantity,
      unitPrice,
      total: roundMoney(unitPrice * quantity),
    });
  }

  const addrLine1 = input.shippingAddress.line1.trim();
  const addrCity = input.shippingAddress.city.trim();
  const addrFullName = input.shippingAddress.fullName.trim() || client.name;
  const addrPhone = (input.shippingAddress.phone || input.customerPhone || client.phone).trim();
  if (!addrLine1 || !addrCity) {
    return { ok: false, error: 'Please provide a shipping street address and city.' };
  }

  const gateway = paymentGateways.find((g) => g.id === input.paymentMethod);
  if (!gateway) {
    return { ok: false, error: 'Selected payment method is invalid.' };
  }

  const coupon = input.couponCode?.trim()
    ? coupons.find(
        (c) => c.code.toUpperCase() === input.couponCode!.trim().toUpperCase() && c.active
      ) ?? null
    : null;

  const totals = calculateOrderTotals({
    items: orderItems,
    coupon,
    flatShippingFee: settings.flatShippingFee,
    freeShippingThreshold: settings.freeShippingThreshold,
    freeShippingByQtyEnabled: settings.freeShippingByQtyEnabled,
    freeShippingMinQty: settings.freeShippingMinQty,
    shippingOverride: input.shippingOverride,
    vatRate: settings.vatRate,
    paymentFee: gateway.fee,
  });

  const affiliateUser = input.affiliateId
    ? users.find((u) => u.id === input.affiliateId && u.affiliateStatus === 'approved') ?? null
    : null;

  const maxDepth = getMaxConfiguredMlmDepth(mlmLevels, settings.categoryMlmRules);
  const sponsorChain = resolveSponsorChain(client.id, users, maxDepth);

  const stamp = Date.parse(nowIso) || Date.now();
  const orderId = `ord-${stamp}`;
  const orderNum = `DA-2026-${1006 + ordersCount}`;
  const paymentStatus = deriveInitialPaymentStatus(input.paymentMethod, input.status);

  const notes = [
    {
      id: `note-${stamp}-1`,
      author: actor!.name,
      text: `Manual order created by ${actor!.name} (${actor!.role.replace('_', ' ')}) and assigned to ${client.name} via ${gateway.title}.`,
      createdAt: nowIso,
    },
  ];
  if (input.adminNote?.trim()) {
    notes.push({
      id: `note-${stamp}-2`,
      author: actor!.name,
      text: input.adminNote.trim(),
      createdAt: nowIso,
    });
  }

  const isInvalidOrderStatus =
    input.status === 'cancelled' || input.status === 'refunded' || input.status === 'failed';

  const priorQualifyingCount = countCustomerQualifyingOrders({
    orders: existingOrders,
    userId: client.id,
    customerEmail: client.email,
  });
  const cashbackEval = calculateOrderCashback({
    subtotal: totals.subtotal,
    discount: totals.discount,
    items: orderItems,
    priorQualifyingOrderCount: priorQualifyingCount,
    settings,
    hasAccount: true,
  });
  const cashbackStatus: Order['cashbackStatus'] =
    !isInvalidOrderStatus && cashbackEval.eligible
      ? shouldCreditCashbackImmediately(input.status)
        ? 'credited'
        : 'pending'
      : undefined;

  if (!isInvalidOrderStatus && cashbackEval.eligible) {
    notes.push({
      id: `note-${stamp}-cb`,
      author: 'System',
      text: `Cashback reward of ${formatMoney(cashbackEval.cashbackAmount, 'MAD')} (${
        cashbackEval.cashbackType === 'percentage'
          ? `${cashbackEval.rateOrAmount}% per item`
          : `${cashbackEval.rateOrAmount} MAD / item × ${cashbackEval.itemCount} items`
      } · Order #${cashbackEval.orderSequence}) ${
        cashbackStatus === 'credited' ? 'credited to customer wallet' : 'pending confirmation'
      }.`,
      createdAt: nowIso,
    });
  }

  const newOrder: Order = {
    id: orderId,
    number: orderNum,
    userId: client.id,
    customerName: client.name,
    customerEmail: client.email,
    customerPhone: addrPhone,
    status: input.status,
    subtotal: totals.subtotal,
    discount: totals.discount,
    couponCode: coupon?.code,
    shipping: totals.shipping,
    tax: totals.tax,
    total: totals.total,
    currency: 'MAD',
    paymentMethod: input.paymentMethod,
    paymentStatus,
    affiliateId: affiliateUser?.id ?? null,
    affiliateCode: affiliateUser?.referralCode ?? null,
    sponsorChainSnapshot: sponsorChain,
    shippingAddress: {
      fullName: addrFullName,
      phone: addrPhone,
      city: addrCity,
      country: input.shippingAddress.country.trim() || 'Morocco',
      line1: addrLine1,
      postalCode: input.shippingAddress.postalCode.trim() || '20000',
    },
    items: orderItems,
    notes,
    cashbackAmount: !isInvalidOrderStatus ? cashbackEval.cashbackAmount : 0,
    cashbackStatus,
    cashbackType: !isInvalidOrderStatus && cashbackEval.eligible ? cashbackEval.cashbackType : undefined,
    cashbackRateOrAmount:
      !isInvalidOrderStatus && cashbackEval.eligible ? cashbackEval.rateOrAmount : undefined,
    customerOrderSequence: cashbackEval.orderSequence,
    createdAt: nowIso,
  };

  let generatedCommissions = isInvalidOrderStatus
    ? []
    : calculateOrderCommissions({
        order: newOrder,
        users,
        products,
        categories,
        mlmLevels,
        settings,
        createdAt: nowIso,
      });

  let updatedUsers = users;
  const walletTransactions: WalletTransaction[] = [];

  if (cashbackStatus === 'credited' && cashbackEval.cashbackAmount > 0) {
    updatedUsers = updatedUsers.map((u) => {
      if (u.id !== client.id) return u;
      const nextBal = roundMoney(u.walletBalance + cashbackEval.cashbackAmount);
      walletTransactions.push({
        id: `wt-cb-${stamp}-${newOrder.id}`,
        userId: u.id,
        type: 'credit',
        amount: cashbackEval.cashbackAmount,
        description: `Cashback reward — Order ${newOrder.number} (${
          cashbackEval.cashbackType === 'percentage'
            ? `${cashbackEval.rateOrAmount}%`
            : `${cashbackEval.rateOrAmount} MAD fixed`
        } · Order #${cashbackEval.orderSequence})`,
        referenceId: newOrder.id,
        balanceAfter: nextBal,
        createdAt: nowIso,
      });
      return { ...u, walletBalance: nextBal };
    });
  }

  if (input.status === 'delivered' || input.status === 'completed') {
    generatedCommissions = generatedCommissions.map((c) => ({
      ...c,
      status: 'approved' as const,
      approvedAt: nowIso,
    }));

    for (const comm of generatedCommissions) {
      updatedUsers = updatedUsers.map((u) => {
        if (u.id !== comm.beneficiaryId) return u;
        const nextBal = roundMoney(u.walletBalance + comm.amount);
        walletTransactions.push({
          id: `wt-app-${stamp}-${comm.id}`,
          userId: u.id,
          type: 'credit',
          amount: comm.amount,
          description: `${
            comm.source === 'affiliate' ? 'Affiliate' : `Referral Tier ${comm.level}`
          } commission approved (${newOrder.number})`,
          referenceId: newOrder.id,
          balanceAfter: nextBal,
          createdAt: nowIso,
        });
        return { ...u, walletBalance: nextBal };
      });
    }
  }

  const updatedProducts = products.map((p) => {
    const orderedQty = lineMap.get(p.id);
    if (!orderedQty) return p;
    return { ...p, stockQty: Math.max(0, p.stockQty - orderedQty) };
  });

  const updatedAffiliateLinks = affiliateUser
    ? affiliateLinks.map((link, idx) => {
        if (link.affiliateId !== affiliateUser.id) return link;
        const firstForAff = affiliateLinks.findIndex((l) => l.affiliateId === affiliateUser.id);
        if (idx !== firstForAff) return link;
        const affComm = generatedCommissions.find((c) => c.source === 'affiliate')?.amount ?? 0;
        return {
          ...link,
          conversions: link.conversions + 1,
          revenue: roundMoney(link.revenue + totals.subtotal),
          commissionEarned: roundMoney(link.commissionEarned + affComm),
        };
      })
    : affiliateLinks;

  return {
    ok: true,
    order: newOrder,
    commissions: generatedCommissions,
    updatedProducts,
    updatedUsers,
    updatedAffiliateLinks,
    walletTransactions,
  };
}
