import { calculateOrderItemCashbackMap } from './cashback';
import { roundMoney } from './commission-engine';
import type {
  Category,
  CommissionRecord,
  Order,
  OrderItem,
  Product,
  StoreSettings,
  User,
} from './types';

export interface OrderDetailLineItem {
  item: OrderItem;
  product: Product | null;
  imageSrc: string;
  slug: string | null;
  categoryNames: string[];
  cashbackShare: number;
}

export interface OrderProductPreview {
  productId: string;
  title: string;
  sku: string;
  variationLabel?: string;
  quantity: number;
  unitPrice: number;
  total: number;
  imageSrc: string;
  slug: string | null;
}

export interface OrderDetailUplineTier {
  level: number;
  sponsorId: string;
  user: User | null;
  commission: CommissionRecord | null;
  commissions: CommissionRecord[];
  totalAmount: number;
}

export interface AdminOrderDetailView {
  order: Order;
  customer: User | null;
  affiliateUser: User | null;
  affiliateCommission: CommissionRecord | null;
  uplineChain: OrderDetailUplineTier[];
  items: OrderDetailLineItem[];
  totalUnits: number;
  totalAffiliateCommission: number;
  totalMlmCommission: number;
  totalCashback: number;
  totalRewardsCost: number;
  netAfterRewards: number;
  freeShippingLabel: string | null;
}

/**
 * Verifies whether a signed-in customer owns (and may inspect) a given order.
 */
export function canCustomerViewOrder(
  order: Pick<Order, 'userId' | 'customerEmail'>,
  user: Pick<User, 'id' | 'email'> | null | undefined
): boolean {
  if (!user) return false;
  if (order.userId && order.userId === user.id) return true;
  return order.customerEmail.trim().toLowerCase() === user.email.trim().toLowerCase();
}

/**
 * Resolves compact product previews (featured/variation image, title, qty, price)
 * for rendering inside the client orders table.
 */
export function getOrderProductPreviews(
  order: Pick<Order, 'items'>,
  products: Product[]
): OrderProductPreview[] {
  const productById = new Map(products.map((p) => [p.id, p]));
  return order.items.map((item) => {
    const product = productById.get(item.productId) ?? null;
    const matchedVariation =
      product?.variations && item.variationId
        ? product.variations.find((v) => v.id === item.variationId) ?? null
        : null;
    return {
      productId: item.productId,
      title: item.title,
      sku: item.sku,
      variationLabel: item.variationLabel,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      total: item.total,
      imageSrc: matchedVariation?.image || product?.featuredImage || '',
      slug: product?.slug ?? null,
    };
  });
}

/**
 * Resolves all customer, product photo, per-item cashback, affiliate,
 * and multi-level referral upline records for the WooCommerce-style
 * Single Order Details pages (admin & client).
 */
export function buildAdminOrderDetailView(params: {
  order: Order;
  users: User[];
  products: Product[];
  categories?: Category[];
  commissions: CommissionRecord[];
  settings: Pick<
    StoreSettings,
    'freeShippingByQtyEnabled' | 'freeShippingMinQty' | 'freeShippingThreshold'
  >;
}): AdminOrderDetailView {
  const { order, users, products, categories = [], commissions, settings } = params;

  const userById = new Map(users.map((u) => [u.id, u]));
  const productById = new Map(products.map((p) => [p.id, p]));
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const customer =
    (order.userId ? userById.get(order.userId) ?? null : null) ??
    users.find(
      (u) => u.email.trim().toLowerCase() === order.customerEmail.trim().toLowerCase()
    ) ??
    null;

  const orderCommissions = commissions.filter((c) => c.orderId === order.id);
  const affiliateCommission =
    orderCommissions.find((c) => c.source === 'affiliate') ?? null;

  const affiliateUser =
    (order.affiliateId ? userById.get(order.affiliateId) ?? null : null) ??
    (affiliateCommission ? userById.get(affiliateCommission.beneficiaryId) ?? null : null);

  const mlmCommissions = orderCommissions
    .filter((c) => c.source === 'mlm')
    .sort((a, b) => (a.level ?? 99) - (b.level ?? 99));

  const mlmByLevel = new Map<number, CommissionRecord[]>();
  for (const comm of mlmCommissions) {
    if (comm.level !== null) {
      const list = mlmByLevel.get(comm.level) ?? [];
      list.push(comm);
      mlmByLevel.set(comm.level, list);
    }
  }

  const maxTierCount = Math.max(
    order.sponsorChainSnapshot.length,
    ...mlmCommissions.map((c) => c.level ?? 0)
  );

  const uplineChain: OrderDetailUplineTier[] = [];
  for (let idx = 0; idx < maxTierCount; idx += 1) {
    const level = idx + 1;
    const tierComms = mlmByLevel.get(level) ?? [];
    const primaryComm = tierComms[0] ?? null;
    const sponsorId = order.sponsorChainSnapshot[idx] ?? primaryComm?.beneficiaryId ?? '';
    if (!sponsorId && tierComms.length === 0) continue;
    const totalAmount = roundMoney(
      tierComms.reduce((sum, c) => sum + c.amount, 0)
    );
    uplineChain.push({
      level,
      sponsorId,
      user: sponsorId ? userById.get(sponsorId) ?? null : null,
      commission: primaryComm,
      commissions: tierComms,
      totalAmount,
    });
  }

  const itemCashbacks = calculateOrderItemCashbackMap(order);
  const items: OrderDetailLineItem[] = order.items.map((item, idx) => {
    const product = productById.get(item.productId) ?? null;
    const matchedVariation =
      product?.variations && item.variationId
        ? product.variations.find((v) => v.id === item.variationId) ?? null
        : null;
    const imageSrc = matchedVariation?.image || product?.featuredImage || '';
    const categoryNames = (product?.categoryIds ?? [])
      .map((catId) => categoryNameById.get(catId))
      .filter((name): name is string => Boolean(name));
    return {
      item,
      product,
      imageSrc,
      slug: product?.slug ?? null,
      categoryNames,
      cashbackShare: itemCashbacks[idx] ?? 0,
    };
  });

  const totalUnits = order.items.reduce(
    (sum, item) => sum + Math.max(0, Math.floor(item.quantity)),
    0
  );

  const totalAffiliateCommission = roundMoney(
    affiliateCommission && affiliateCommission.status !== 'reversed'
      ? affiliateCommission.amount
      : 0
  );
  const totalMlmCommission = roundMoney(
    mlmCommissions
      .filter((c) => c.status !== 'reversed')
      .reduce((sum, c) => sum + c.amount, 0)
  );
  const totalCashback = roundMoney(
    order.cashbackStatus !== 'reversed' ? order.cashbackAmount ?? 0 : 0
  );
  const totalRewardsCost = roundMoney(
    totalAffiliateCommission + totalMlmCommission + totalCashback
  );
  const netAfterRewards = roundMoney(
    Math.max(0, order.subtotal - order.discount - totalRewardsCost)
  );

  let freeShippingLabel: string | null = null;
  if (order.shipping === 0) {
    if (
      settings.freeShippingByQtyEnabled &&
      settings.freeShippingMinQty > 0 &&
      totalUnits > settings.freeShippingMinQty
    ) {
      freeShippingLabel = `Free (Over ${settings.freeShippingMinQty} items)`;
    } else if (
      settings.freeShippingThreshold > 0 &&
      order.subtotal - order.discount >= settings.freeShippingThreshold
    ) {
      freeShippingLabel = `Free (Threshold met)`;
    } else {
      freeShippingLabel = 'Free';
    }
  }

  return {
    order,
    customer,
    affiliateUser,
    affiliateCommission,
    uplineChain,
    items,
    totalUnits,
    totalAffiliateCommission,
    totalMlmCommission,
    totalCashback,
    totalRewardsCost,
    netAfterRewards,
    freeShippingLabel,
  };
}
