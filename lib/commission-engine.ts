import type {
  CommissionRecord,
  Coupon,
  CurrencyCode,
  MlmLevel,
  MlmTreeNode,
  Order,
  OrderItem,
  PayoutRequest,
  PayoutSource,
  Product,
  StoreSettings,
  User,
} from './types';

import { getActiveExchangeRates, type ExchangeRatesMap } from './exchange-rates';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMoney(
  amountInMad: number,
  currency: CurrencyCode = 'MAD',
  ratesOverride?: ExchangeRatesMap
): string {
  const rates = ratesOverride ?? getActiveExchangeRates();
  const rate = rates[currency] ?? 1;
  const converted = roundMoney(amountInMad * rate);
  if (currency === 'MAD') {
    return `${converted.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} MAD`;
  }
  const symbol = currency === 'EUR' ? '€' : '$';
  return `${symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function getEffectiveProductPrice(product: Product): number {
  if (product.salePrice !== null && product.salePrice > 0 && product.salePrice < product.regularPrice) {
    return product.salePrice;
  }
  return product.regularPrice;
}

export interface OrderTotalsResult {
  subtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  paymentFee: number;
  total: number;
  totalQuantity: number;
  freeShippingReason: 'quantity' | 'amount' | null;
}

export function calculateOrderTotals(params: {
  items: { unitPrice: number; quantity: number }[];
  coupon?: Coupon | null;
  flatShippingFee: number;
  freeShippingThreshold: number;
  freeShippingByQtyEnabled?: boolean;
  freeShippingMinQty?: number;
  shippingOverride?: number | null;
  vatRate?: number;
  paymentFee?: number;
}): OrderTotalsResult {
  const subtotal = roundMoney(
    params.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  );
  const totalQuantity = params.items.reduce(
    (sum, item) => sum + Math.max(0, Math.floor(item.quantity)),
    0
  );

  let discount = 0;
  if (params.coupon && params.coupon.active && subtotal >= params.coupon.minOrderAmount) {
    if (params.coupon.type === 'percentage') {
      discount = roundMoney((subtotal * params.coupon.value) / 100);
    } else {
      discount = roundMoney(Math.min(params.coupon.value, subtotal));
    }
  }

  const netAfterDiscount = roundMoney(Math.max(0, subtotal - discount));
  const safeFlatShipping = roundMoney(Math.max(0, params.flatShippingFee || 0));
  const minQtyThreshold = Math.max(0, Math.floor(params.freeShippingMinQty ?? 0));
  const qualifiesFreeByQty =
    Boolean(params.freeShippingByQtyEnabled) &&
    minQtyThreshold > 0 &&
    totalQuantity > minQtyThreshold;
  const qualifiesFreeByAmount =
    params.freeShippingThreshold > 0 && netAfterDiscount >= params.freeShippingThreshold;

  let shipping = 0;
  let freeShippingReason: 'quantity' | 'amount' | null = null;

  if (netAfterDiscount > 0) {
    if (
      typeof params.shippingOverride === 'number' &&
      Number.isFinite(params.shippingOverride) &&
      params.shippingOverride >= 0
    ) {
      shipping = roundMoney(params.shippingOverride);
    } else if (qualifiesFreeByQty) {
      shipping = 0;
      freeShippingReason = 'quantity';
    } else if (qualifiesFreeByAmount) {
      shipping = 0;
      freeShippingReason = 'amount';
    } else {
      shipping = safeFlatShipping;
    }
  }

  const effectiveVatRate = Math.max(0, params.vatRate ?? 0);
  const tax = effectiveVatRate > 0 ? roundMoney((netAfterDiscount * effectiveVatRate) / 100) : 0;
  const paymentFee = roundMoney(params.paymentFee ?? 0);
  const total = roundMoney(netAfterDiscount + shipping + tax + paymentFee);

  return {
    subtotal,
    discount,
    shipping,
    tax,
    paymentFee,
    total,
    totalQuantity,
    freeShippingReason,
  };
}

/**
 * Traverses sponsorId links upward from a buyer while preventing cycles.
 * Returns ordered upline user IDs: [Level 1 sponsor, Level 2 sponsor, ...].
 */
export function resolveSponsorChain(
  buyerId: string | null,
  users: User[],
  maxDepth: number
): string[] {
  if (!buyerId || maxDepth <= 0) return [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  const chain: string[] = [];
  const visited = new Set<string>([buyerId]);

  let current = userMap.get(buyerId);
  while (current && current.sponsorId && chain.length < maxDepth) {
    const sponsorId = current.sponsorId;
    if (visited.has(sponsorId)) {
      break; // Cycle protection
    }
    const sponsor = userMap.get(sponsorId);
    if (!sponsor) break;
    visited.add(sponsorId);
    chain.push(sponsor.id);
    current = sponsor;
  }

  return chain;
}

/**
 * Computes Affiliate & MLM commissions for an order based on PRD rules:
 * - Policy: stack | affiliate_priority | mlm_only | affiliate_only
 * - Self-referral protection for Affiliate
 * - Per-product affiliate override & MLM exclusion
 * - Configurable MLM levels (percentage or fixed)
 */
export function calculateOrderCommissions(params: {
  order: Pick<
    Order,
    'id' | 'number' | 'userId' | 'subtotal' | 'discount' | 'affiliateId' | 'items'
  >;
  users: User[];
  products: Product[];
  mlmLevels: MlmLevel[];
  settings: StoreSettings;
  createdAt?: string;
}): CommissionRecord[] {
  const { order, users, products, mlmLevels, settings } = params;
  const createdAt = params.createdAt ?? new Date().toISOString();
  const userMap = new Map(users.map((u) => [u.id, u]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const results: CommissionRecord[] = [];

  const netOrderBase = roundMoney(Math.max(0, order.subtotal - order.discount));
  if (netOrderBase <= 0) return results;

  const discountRatio = order.subtotal > 0 ? netOrderBase / order.subtotal : 1;

  // Determine whether affiliate commission is eligible
  const affiliateUser = order.affiliateId ? userMap.get(order.affiliateId) : undefined;
  const isSelfReferral = Boolean(
    affiliateUser && order.userId && affiliateUser.id === order.userId
  );
  const affiliateEligible = Boolean(
    settings.affiliateEnabled &&
      settings.programPolicy !== 'mlm_only' &&
      affiliateUser &&
      affiliateUser.affiliateStatus === 'approved' &&
      !(settings.affiliateBlockSelfReferral && isSelfReferral)
  );

  // 1. Affiliate Commission
  if (affiliateEligible && affiliateUser) {
    let affiliateTotal = 0;
    const defaultRate = affiliateUser.affiliateCommissionOverride ?? settings.affiliateDefaultRate;
    let allFixed = order.items.length > 0;
    let singleFixedRate: number | null = null;
    let singlePctRate: number | null = null;

    for (const item of order.items) {
      const product = productMap.get(item.productId);
      const itemNet = item.total * discountRatio;
      const overrideVal = product?.affiliateCommissionOverride;
      const overrideType = product?.affiliateCommissionType ?? 'percentage';

      if (overrideVal != null && overrideType === 'fixed') {
        affiliateTotal += overrideVal * item.quantity;
        singleFixedRate = singleFixedRate === null ? overrideVal : singleFixedRate;
      } else {
        allFixed = false;
        const rate = overrideVal != null ? overrideVal : defaultRate;
        affiliateTotal += (itemNet * rate) / 100;
        singlePctRate = singlePctRate === null ? rate : singlePctRate;
      }
    }

    const roundedAffiliate = roundMoney(affiliateTotal);
    if (roundedAffiliate > 0) {
      const recordType = allFixed && singleFixedRate !== null ? 'fixed' : 'percentage';
      const recordRate =
        recordType === 'fixed' ? singleFixedRate! : (singlePctRate ?? defaultRate);
      results.push({
        id: `comm-aff-${order.id}-${affiliateUser.id}`,
        orderId: order.id,
        orderNumber: order.number,
        beneficiaryId: affiliateUser.id,
        beneficiaryName: affiliateUser.name,
        source: 'affiliate',
        level: null,
        type: recordType,
        rateOrAmount: recordRate,
        baseAmount: netOrderBase,
        amount: roundedAffiliate,
        status: 'pending',
        policyApplied: settings.programPolicy,
        createdAt,
      });
    }
  }

  // 2. Referral Network (Multi-Tier Downline Product Purchase Commissions)
  const shouldRunMlm =
    settings.mlmEnabled &&
    settings.programPolicy !== 'affiliate_only' &&
    !(settings.programPolicy === 'affiliate_priority' && results.length > 0) &&
    netOrderBase >= settings.mlmMinOrderAmount;

  if (shouldRunMlm && order.userId) {
    let mlmEligibleBase = 0;
    let mlmEligibleUnits = 0;

    for (const item of order.items as OrderItem[]) {
      const product = productMap.get(item.productId);
      if (product?.mlmExcluded) continue;
      mlmEligibleBase += item.total * discountRatio;
      mlmEligibleUnits += Math.max(0, item.quantity);
    }

    mlmEligibleBase = roundMoney(mlmEligibleBase);

    if (mlmEligibleBase > 0 && mlmEligibleUnits > 0) {
      const activeLevels = [...mlmLevels]
        .filter((l) => l.active)
        .sort((a, b) => a.level - b.level);

      const maxLevel = activeLevels.reduce((max, l) => Math.max(max, l.level), 0);
      const sponsorChain = resolveSponsorChain(order.userId, users, maxLevel);

      for (const levelConfig of activeLevels) {
        const sponsorId = sponsorChain[levelConfig.level - 1];
        if (!sponsorId) continue;
        const sponsor = userMap.get(sponsorId);
        if (!sponsor || sponsor.status !== 'active') continue;

        const amount =
          levelConfig.type === 'percentage'
            ? roundMoney((mlmEligibleBase * levelConfig.value) / 100)
            : roundMoney(levelConfig.value * mlmEligibleUnits);

        if (amount > 0) {
          results.push({
            id: `comm-mlm-${order.id}-l${levelConfig.level}-${sponsor.id}`,
            orderId: order.id,
            orderNumber: order.number,
            beneficiaryId: sponsor.id,
            beneficiaryName: sponsor.name,
            source: 'mlm',
            level: levelConfig.level,
            type: levelConfig.type,
            rateOrAmount: levelConfig.value,
            baseAmount: mlmEligibleBase,
            amount,
            status: 'pending',
            policyApplied: settings.programPolicy,
            createdAt,
          });
        }
      }
    }
  }

  return results;
}

export interface ProductDownlineCommissionTierRow {
  level: number;
  type: 'percentage' | 'fixed';
  value: number;
  beneficiaryId: string | null;
  beneficiaryName: string | null;
  beneficiaryCode: string | null;
  payout: number;
}

export interface ProductDownlineSimulationResult {
  unitPrice: number;
  quantity: number;
  purchaseSubtotal: number;
  excluded: boolean;
  belowMinOrder: boolean;
  tiers: ProductDownlineCommissionTierRow[];
  totalPool: number;
}

/**
 * Simulates upline Referral Network commissions when a downline member purchases
 * a specific product and quantity using the currently configured tier levels.
 */
export function simulateProductDownlineCommissions(params: {
  product: Product | null;
  quantity: number;
  buyerId: string | null;
  users: User[];
  levels: MlmLevel[];
  minOrderAmount: number;
}): ProductDownlineSimulationResult {
  const { product, buyerId, users, levels, minOrderAmount } = params;
  const quantity = Math.max(1, Math.floor(params.quantity) || 1);
  const unitPrice = product ? getEffectiveProductPrice(product) : 0;
  const purchaseSubtotal = roundMoney(unitPrice * quantity);
  const excluded = Boolean(product?.mlmExcluded);
  const belowMinOrder = purchaseSubtotal < Math.max(0, minOrderAmount);

  const activeLevels = [...levels]
    .filter((l) => l.active)
    .map((l, idx) => ({ ...l, effectiveLevel: idx + 1 }));

  const userMap = new Map(users.map((u) => [u.id, u]));
  const sponsorChain = buyerId
    ? resolveSponsorChain(buyerId, users, activeLevels.length)
    : [];

  const eligible = Boolean(product) && !excluded && !belowMinOrder && purchaseSubtotal > 0;

  const tiers: ProductDownlineCommissionTierRow[] = activeLevels.map((lvl) => {
    const sponsorId = buyerId ? (sponsorChain[lvl.effectiveLevel - 1] ?? null) : null;
    const sponsor = sponsorId ? userMap.get(sponsorId) : undefined;
    const hasRecipient = !buyerId || Boolean(sponsor && sponsor.status === 'active');

    const rawPayout =
      lvl.type === 'percentage'
        ? roundMoney((purchaseSubtotal * lvl.value) / 100)
        : roundMoney(lvl.value * quantity);

    return {
      level: lvl.effectiveLevel,
      type: lvl.type,
      value: lvl.value,
      beneficiaryId: sponsor?.id ?? null,
      beneficiaryName: sponsor?.name ?? null,
      beneficiaryCode: sponsor?.referralCode ?? null,
      payout: eligible && hasRecipient ? rawPayout : 0,
    };
  });

  const totalPool = roundMoney(tiers.reduce((sum, t) => sum + t.payout, 0));

  return {
    unitPrice,
    quantity,
    purchaseSubtotal,
    excluded,
    belowMinOrder,
    tiers,
    totalPool,
  };
}

/**
 * Reverses commissions associated with a refunded or cancelled order.
 */
export function reverseOrderCommissions(
  commissions: CommissionRecord[],
  orderId: string
): CommissionRecord[] {
  return commissions.map((c) =>
    c.orderId === orderId && c.status !== 'reversed'
      ? { ...c, status: 'reversed' }
      : c
  );
}

/**
 * Builds an interactive MLM referral tree rooted at rootUserId with cycle safety.
 */
export function buildMlmTree(params: {
  rootUserId: string;
  users: User[];
  orders: Order[];
  commissions: CommissionRecord[];
  maxDepth?: number;
}): MlmTreeNode | null {
  const { rootUserId, users, orders, commissions, maxDepth = 5 } = params;
  const userMap = new Map(users.map((u) => [u.id, u]));
  const rootUser = userMap.get(rootUserId);
  if (!rootUser) return null;

  const validOrders = orders.filter(
    (o) => !['cancelled', 'refunded', 'failed'].includes(o.status)
  );

  const personalSalesMap = new Map<string, number>();
  for (const order of validOrders) {
    if (!order.userId) continue;
    personalSalesMap.set(
      order.userId,
      roundMoney((personalSalesMap.get(order.userId) ?? 0) + order.total)
    );
  }

  const childrenBySponsor = new Map<string, User[]>();
  for (const user of users) {
    if (!user.sponsorId) continue;
    const list = childrenBySponsor.get(user.sponsorId) ?? [];
    list.push(user);
    childrenBySponsor.set(user.sponsorId, list);
  }

  const buildNode = (
    user: User,
    depth: number,
    ancestors: Set<string>
  ): MlmTreeNode => {
    const nextAncestors = new Set(ancestors);
    nextAncestors.add(user.id);

    const directChildren =
      depth < maxDepth
        ? (childrenBySponsor.get(user.id) ?? []).filter((c) => !nextAncestors.has(c.id))
        : [];

    const childNodes = directChildren.map((child) =>
      buildNode(child, depth + 1, nextAncestors)
    );

    const personalSales = personalSalesMap.get(user.id) ?? 0;
    const downlineSales = childNodes.reduce(
      (sum, child) => sum + child.personalSales + child.teamSales,
      0
    );
    const totalDownlineCount = childNodes.reduce(
      (sum, child) => sum + 1 + child.totalDownlineCount,
      0
    );

    // Commissions generated for the root user by this node's orders
    const nodeOrderIds = new Set(
      validOrders.filter((o) => o.userId === user.id).map((o) => o.id)
    );
    const commissionsGenerated = roundMoney(
      commissions
        .filter(
          (c) =>
            c.beneficiaryId === rootUserId &&
            c.source === 'mlm' &&
            c.status !== 'reversed' &&
            nodeOrderIds.has(c.orderId)
        )
        .reduce((sum, c) => sum + c.amount, 0)
    );

    return {
      user,
      level: depth,
      personalSales,
      teamSales: roundMoney(downlineSales),
      commissionsGenerated,
      directCount: childNodes.length,
      totalDownlineCount,
      children: childNodes,
    };
  };

  return buildNode(rootUser, 0, new Set<string>());
}

/**
 * Flattens an MLM tree into level summaries (L1, L2, L3...) for reports & tables.
 */
export function summarizeMlmLevels(tree: MlmTreeNode | null): {
  level: number;
  memberCount: number;
  salesVolume: number;
  commissionsEarned: number;
}[] {
  if (!tree) return [];
  const buckets = new Map<
    number,
    { memberCount: number; salesVolume: number; commissionsEarned: number }
  >();

  const walk = (node: MlmTreeNode) => {
    if (node.level > 0) {
      const current = buckets.get(node.level) ?? {
        memberCount: 0,
        salesVolume: 0,
        commissionsEarned: 0,
      };
      current.memberCount += 1;
      current.salesVolume = roundMoney(current.salesVolume + node.personalSales);
      current.commissionsEarned = roundMoney(
        current.commissionsEarned + node.commissionsGenerated
      );
      buckets.set(node.level, current);
    }
    for (const child of node.children) {
      walk(child);
    }
  };

  walk(tree);

  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([level, stats]) => ({ level, ...stats }));
}

export interface ProgramPayoutSummary {
  source: PayoutSource;
  totalEarned: number;
  pendingHold: number;
  approvedEarnings: number;
  requestedPayouts: number;
  approvedPayouts: number;
  paidPayouts: number;
  outstandingLiability: number;
}

/**
 * Computes separate financial payout metrics for Affiliate or MLM Commission programs.
 * Pass userId = null for store-wide admin totals, or a specific userId for customer portal totals.
 */
export function calculateProgramPayoutSummary(params: {
  source: PayoutSource;
  commissions: CommissionRecord[];
  payoutRequests: PayoutRequest[];
  userId?: string | null;
}): ProgramPayoutSummary {
  const { source, commissions, payoutRequests, userId } = params;

  const scopedComms = commissions.filter(
    (c) =>
      c.source === source &&
      c.status !== 'reversed' &&
      (!userId || c.beneficiaryId === userId)
  );

  const scopedPayouts = payoutRequests.filter(
    (p) =>
      (p.source ?? 'affiliate') === source &&
      (!userId || p.userId === userId)
  );

  const pendingHold = roundMoney(
    scopedComms.filter((c) => c.status === 'pending').reduce((s, c) => s + c.amount, 0)
  );
  const approvedEarnings = roundMoney(
    scopedComms
      .filter((c) => c.status === 'approved' || c.status === 'paid')
      .reduce((s, c) => s + c.amount, 0)
  );
  const totalEarned = roundMoney(pendingHold + approvedEarnings);

  const requestedPayouts = roundMoney(
    scopedPayouts
      .filter((p) => p.status === 'requested' || p.status === 'pending')
      .reduce((s, p) => s + p.amount, 0)
  );
  const approvedPayouts = roundMoney(
    scopedPayouts.filter((p) => p.status === 'approved').reduce((s, p) => s + p.amount, 0)
  );
  const paidPayouts = roundMoney(
    scopedPayouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amount, 0)
  );
  const outstandingLiability = roundMoney(requestedPayouts + approvedPayouts);

  return {
    source,
    totalEarned,
    pendingHold,
    approvedEarnings,
    requestedPayouts,
    approvedPayouts,
    paidPayouts,
    outstandingLiability,
  };
}

