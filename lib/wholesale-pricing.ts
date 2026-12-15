import { getCategoryDescendantIds } from './category-breadcrumbs';
import { getEffectiveProductPrice, roundMoney } from './commission-engine';
import { resolveCategoryFeaturedImage } from './homepage-sections';
import { isDefaultCategory } from './product-media';
import {
  formatVariationLabel,
  getEffectiveVariationPrice,
  getProductPriceSummary,
  getProductTotalStock,
  getProductType,
} from './product-variants';
import type { CartItem, Category, CommissionValueType, Product } from './types';

export const DEFAULT_WHOLESALE_MIN_ORDER_QTY = 5;

export interface AffiliatePayoutPreview {
  mode: 'default' | CommissionValueType;
  payoutPerUnit: number;
  effectivePercent: number;
  label: string;
}

/**
 * Computes the live affiliate payout preview per unit in MAD based on the product's
 * effective retail price and configured affiliate pricing mode (default, percentage, or fixed).
 */
export function calculateAffiliatePayoutPreview(params: {
  basePrice: number;
  mode: 'default' | CommissionValueType;
  value: number | null;
  storeDefaultRate: number;
  storeDefaultType?: CommissionValueType;
}): AffiliatePayoutPreview {
  const safeBase = Number.isFinite(params.basePrice) && params.basePrice > 0 ? params.basePrice : 0;
  const safeDefaultRate =
    Number.isFinite(params.storeDefaultRate) && params.storeDefaultRate >= 0
      ? params.storeDefaultRate
      : 0;
  const storeDefaultType: CommissionValueType =
    params.storeDefaultType === 'fixed' ? 'fixed' : 'percentage';

  if (params.mode === 'default') {
    if (storeDefaultType === 'fixed') {
      const payoutPerUnit = roundMoney(safeDefaultRate);
      const effectivePercent = safeBase > 0 ? roundMoney((payoutPerUnit / safeBase) * 100) : 0;
      return {
        mode: 'default',
        payoutPerUnit,
        effectivePercent,
        label: `Store default (${payoutPerUnit} MAD / unit)`,
      };
    }
    const payoutPerUnit = roundMoney((safeBase * safeDefaultRate) / 100);
    return {
      mode: 'default',
      payoutPerUnit,
      effectivePercent: roundMoney(safeDefaultRate),
      label: `Store default (${safeDefaultRate}%)`,
    };
  }

  const parsed = params.value !== null && Number.isFinite(params.value) && params.value >= 0 ? params.value : 0;

  if (params.mode === 'fixed') {
    const payoutPerUnit = roundMoney(parsed);
    const effectivePercent = safeBase > 0 ? roundMoney((payoutPerUnit / safeBase) * 100) : 0;
    return {
      mode: 'fixed',
      payoutPerUnit,
      effectivePercent,
      label: `Fixed (${payoutPerUnit} MAD / unit)`,
    };
  }

  const clampedPct = Math.min(100, parsed);
  const payoutPerUnit = roundMoney((safeBase * clampedPct) / 100);
  return {
    mode: 'percentage',
    payoutPerUnit,
    effectivePercent: roundMoney(clampedPct),
    label: `Percentage (${clampedPct}%)`,
  };
}

/**
 * Returns the wholesale unit price in MAD for a product or specific variation.
 * Returns null if the product/variation is not configured for wholesale.
 */
export function getWholesaleUnitPrice(
  product: Pick<Product, 'productType' | 'wholesalePrice' | 'variations'>,
  variationId?: string
): number | null {
  if (getProductType(product) === 'variable' && (product.variations?.length ?? 0) > 0) {
    if (variationId) {
      const variation = product.variations?.find((v) => v.id === variationId && v.enabled);
      if (variation && variation.wholesalePrice != null && variation.wholesalePrice > 0) {
        return roundMoney(variation.wholesalePrice);
      }
    }
    if (product.wholesalePrice != null && product.wholesalePrice > 0) {
      return roundMoney(product.wholesalePrice);
    }
    const firstVarWs = product.variations?.find(
      (v) => v.enabled && v.wholesalePrice != null && v.wholesalePrice > 0
    );
    return firstVarWs?.wholesalePrice != null ? roundMoney(firstVarWs.wholesalePrice) : null;
  }

  if (product.wholesalePrice != null && product.wholesalePrice > 0) {
    return roundMoney(product.wholesalePrice);
  }
  return null;
}

/**
 * Checks whether a product is published and has a valid wholesale price configured.
 */
export function isWholesaleEligibleProduct(product: Product): boolean {
  if (product.status !== 'published') return false;
  return getWholesaleUnitPrice(product) !== null;
}

export interface WholesalePriceSummary {
  minWholesalePrice: number;
  maxWholesalePrice: number;
  isRange: boolean;
  retailComparisonPrice: number;
  savingsPercent: number;
  minQty: number;
}

export function getWholesalePriceSummary(product: Product): WholesalePriceSummary | null {
  const retailSummary = getProductPriceSummary(product);
  const minQty = Math.max(1, product.wholesaleMinQty ?? DEFAULT_WHOLESALE_MIN_ORDER_QTY);

  if (getProductType(product) === 'variable' && (product.variations?.length ?? 0) > 0) {
    const enabled = (product.variations ?? []).filter((v) => v.enabled);
    const prices = enabled
      .map((v) =>
        v.wholesalePrice != null && v.wholesalePrice > 0
          ? roundMoney(v.wholesalePrice)
          : product.wholesalePrice != null && product.wholesalePrice > 0
            ? roundMoney(product.wholesalePrice)
            : null
      )
      .filter((p): p is number => p !== null);

    if (prices.length === 0) return null;
    const minWholesalePrice = Math.min(...prices);
    const maxWholesalePrice = Math.max(...prices);
    const savingsPercent =
      retailSummary.minPrice > minWholesalePrice
        ? Math.round(((retailSummary.minPrice - minWholesalePrice) / retailSummary.minPrice) * 100)
        : 0;

    return {
      minWholesalePrice,
      maxWholesalePrice,
      isRange: minWholesalePrice !== maxWholesalePrice,
      retailComparisonPrice: retailSummary.minPrice,
      savingsPercent,
      minQty,
    };
  }

  if (product.wholesalePrice == null || product.wholesalePrice <= 0) {
    return null;
  }

  const wsPrice = roundMoney(product.wholesalePrice);
  const retailPrice = getEffectiveProductPrice(product);
  const savingsPercent =
    retailPrice > wsPrice ? Math.round(((retailPrice - wsPrice) / retailPrice) * 100) : 0;

  return {
    minWholesalePrice: wsPrice,
    maxWholesalePrice: wsPrice,
    isRange: false,
    retailComparisonPrice: retailPrice,
    savingsPercent,
    minQty,
  };
}

/**
 * Filters published wholesale-eligible products by selected category (including sub-categories)
 * and search query (title, SKU, description, category name, or variation SKU/options).
 */
export function filterWholesaleProducts(
  products: Product[],
  categories: Category[],
  options: { categoryId?: string | null; search?: string }
): Product[] {
  const q = (options.search ?? '').trim().toLowerCase();
  const categoryScope =
    options.categoryId && options.categoryId !== 'all'
      ? new Set(getCategoryDescendantIds(categories, options.categoryId))
      : null;
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  return products.filter((p) => {
    if (!isWholesaleEligibleProduct(p)) return false;

    if (categoryScope) {
      const inCategory = p.categoryIds.some((id) => categoryScope.has(id));
      if (!inCategory) return false;
    }

    if (q) {
      const matchesCategory = p.categoryIds.some((id) => {
        let current = categoryById.get(id);
        const visited = new Set<string>();
        while (current && !visited.has(current.id)) {
          visited.add(current.id);
          if (current.name.toLowerCase().includes(q) || current.slug.toLowerCase().includes(q)) {
            return true;
          }
          current = current.parentId ? categoryById.get(current.parentId) : undefined;
        }
        return false;
      });

      const matchesVariation = (p.variations ?? []).some(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          Object.values(v.attributes).some((val) => val.toLowerCase().includes(q))
      );

      const matches =
        p.title.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        matchesCategory ||
        matchesVariation;
      if (!matches) return false;
    }

    return true;
  });
}

export const WHOLESALE_CAROUSEL_VISIBLE = 5;
export const WHOLESALE_CAROUSEL_MAX = 10;

export interface WholesaleCategoryCardItem {
  category: Category;
  productCount: number;
  previewImage: string | null;
}

/**
 * Returns all visible non-default categories enriched with wholesale product count
 * and resolved featured image, ordered with populated wholesale categories first.
 */
export function getWholesaleCategoryDirectory(
  categories: Category[],
  wholesaleProducts: Product[]
): WholesaleCategoryCardItem[] {
  const visible = categories
    .filter((c) => c.visible && !isDefaultCategory(c))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return visible
    .map((category) => {
      const matching = filterWholesaleProducts(wholesaleProducts, categories, {
        categoryId: category.id,
      });
      return {
        category,
        productCount: matching.length,
        previewImage: resolveCategoryFeaturedImage(category, matching),
      };
    })
    .sort((a, b) => {
      if (a.productCount > 0 && b.productCount === 0) return -1;
      if (a.productCount === 0 && b.productCount > 0) return 1;
      if (b.productCount !== a.productCount) return b.productCount - a.productCount;
      return a.category.sortOrder - b.category.sortOrder;
    });
}

/**
 * Returns up to `maxItems` (default: 10) categories for the horizontal Wholesale Categories Carousel
 * (displaying 5 at a time and scrolling cleanly up to 10).
 */
export function getWholesaleCarouselCategories(
  categories: Category[],
  wholesaleProducts: Product[],
  maxItems: number = WHOLESALE_CAROUSEL_MAX
): WholesaleCategoryCardItem[] {
  const limit = Math.max(1, Math.floor(maxItems));
  return getWholesaleCategoryDirectory(categories, wholesaleProducts).slice(0, limit);
}

export const WHOLESALE_PAGE_SIZE = 6;

export interface WholesalePaginationResult<T> {
  items: T[];
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  hasPrev: boolean;
  hasNext: boolean;
}

/**
 * Slices a wholesale product list into fixed-size pages (default: 6 products per page),
 * safely clamping out-of-range page numbers when filters narrow the catalog.
 */
export function paginateWholesaleProducts<T>(
  items: T[],
  requestedPage: number,
  pageSize: number = WHOLESALE_PAGE_SIZE
): WholesalePaginationResult<T> {
  const safePageSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize));
  const currentPage = Math.min(totalPages, Math.max(1, Math.floor(requestedPage || 1)));
  const sliceStart = (currentPage - 1) * safePageSize;
  const pageItems = items.slice(sliceStart, sliceStart + safePageSize);

  return {
    items: pageItems,
    currentPage,
    pageSize: safePageSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : sliceStart + 1,
    endIndex: totalItems === 0 ? 0 : sliceStart + pageItems.length,
    hasPrev: currentPage > 1,
    hasNext: currentPage < totalPages,
  };
}

export interface WholesaleCartLine {
  lineKey: string;
  productId: string;
  variationId?: string;
  variationLabel?: string;
  product: Product;
  sku: string;
  displayImage: string;
  quantity: number;
  availableStock: number;
  wholesaleUnitPrice: number;
  retailUnitPrice: number;
  lineTotal: number;
  lineSavings: number;
}

export interface WholesaleCartSummary {
  lines: WholesaleCartLine[];
  totalUnits: number;
  minTotalUnits: number;
  remainingToUnlock: number;
  meetsMinimum: boolean;
  progressPercent: number;
  wholesaleSubtotal: number;
  retailSubtotal: number;
  totalSavings: number;
}

/**
 * Evaluates a customer's wholesale cart against the global minimum-quantity rule (default: 5 products total).
 */
export function evaluateWholesaleCart(
  cartItems: CartItem[],
  products: Product[],
  minTotalUnits: number = DEFAULT_WHOLESALE_MIN_ORDER_QTY
): WholesaleCartSummary {
  const safeMin = Math.max(1, Math.round(minTotalUnits));
  const productById = new Map(products.map((p) => [p.id, p]));
  const lines: WholesaleCartLine[] = [];

  for (const item of cartItems) {
    if (item.quantity <= 0) continue;
    const product = productById.get(item.productId);
    if (!product || !isWholesaleEligibleProduct(product)) continue;

    const variation = item.variationId
      ? product.variations?.find((v) => v.id === item.variationId && v.enabled)
      : undefined;
    const wholesaleUnitPrice = getWholesaleUnitPrice(product, variation?.id);
    if (wholesaleUnitPrice === null) continue;

    const retailUnitPrice = variation
      ? getEffectiveVariationPrice(variation)
      : getEffectiveProductPrice(product);
    const availableStock = variation ? variation.stockQty : getProductTotalStock(product);
    const variationLabel =
      item.variationLabel || (variation ? formatVariationLabel(variation.attributes) : undefined);

    const lineTotal = roundMoney(wholesaleUnitPrice * item.quantity);
    const retailTotal = roundMoney(retailUnitPrice * item.quantity);
    const lineSavings = roundMoney(Math.max(0, retailTotal - lineTotal));

    lines.push({
      lineKey: `${item.productId}::${variation?.id ?? 'simple'}`,
      productId: product.id,
      variationId: variation?.id,
      variationLabel,
      product,
      sku: variation?.sku || product.sku,
      displayImage: variation?.image || product.featuredImage,
      quantity: item.quantity,
      availableStock,
      wholesaleUnitPrice,
      retailUnitPrice,
      lineTotal,
      lineSavings,
    });
  }

  const totalUnits = lines.reduce((sum, l) => sum + l.quantity, 0);
  const remainingToUnlock = Math.max(0, safeMin - totalUnits);
  const meetsMinimum = totalUnits >= safeMin;
  const progressPercent = Math.min(100, Math.round((totalUnits / safeMin) * 100));
  const wholesaleSubtotal = roundMoney(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const retailSubtotal = roundMoney(
    lines.reduce((sum, l) => sum + l.retailUnitPrice * l.quantity, 0)
  );
  const totalSavings = roundMoney(Math.max(0, retailSubtotal - wholesaleSubtotal));

  return {
    lines,
    totalUnits,
    minTotalUnits: safeMin,
    remainingToUnlock,
    meetsMinimum,
    progressPercent,
    wholesaleSubtotal,
    retailSubtotal,
    totalSavings,
  };
}

/**
 * Validates that a wholesale order satisfies the minimum total units rule (>= 5)
 * and that all requested quantities are in stock.
 */
export function validateWholesaleOrder(
  cartItems: CartItem[],
  products: Product[],
  minTotalUnits: number = DEFAULT_WHOLESALE_MIN_ORDER_QTY
): { ok: true; summary: WholesaleCartSummary } | { ok: false; error: string; summary: WholesaleCartSummary } {
  const summary = evaluateWholesaleCart(cartItems, products, minTotalUnits);

  if (summary.lines.length === 0) {
    return {
      ok: false,
      error: 'Add wholesale products to your order first.',
      summary,
    };
  }

  if (!summary.meetsMinimum) {
    return {
      ok: false,
      error: `Wholesale orders require at least ${summary.minTotalUnits} products in total (${summary.remainingToUnlock} more needed).`,
      summary,
    };
  }

  const overStockLine = summary.lines.find((l) => l.quantity > l.availableStock);
  if (overStockLine) {
    return {
      ok: false,
      error: `Only ${overStockLine.availableStock} unit(s) of "${overStockLine.product.title}" are currently in stock.`,
      summary,
    };
  }

  return { ok: true, summary };
}
