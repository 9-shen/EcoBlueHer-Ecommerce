import type {
  Product,
  ProductAttribute,
  ProductType,
  ProductVariation,
} from './types';

export const MAX_GENERATED_VARIATIONS = 64;

export function getProductType(product: Pick<Product, 'productType' | 'variations'>): ProductType {
  if (product.productType === 'variable') return 'variable';
  return 'simple';
}

export function parseAttributeValues(raw: string): string[] {
  const seen = new Set<string>();
  const values: string[] = [];
  for (const token of raw.split(/[,|;\n]+/)) {
    const clean = token.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    values.push(clean);
  }
  return values;
}

export function buildVariationKey(attributes: Record<string, string>): string {
  return Object.entries(attributes)
    .map(([k, v]) => `${k.trim().toLowerCase()}=${v.trim().toLowerCase()}`)
    .sort()
    .join('|');
}

export function formatVariationLabel(attributes: Record<string, string>): string {
  return Object.entries(attributes)
    .filter(([, value]) => Boolean(value?.trim()))
    .map(([name, value]) => `${name}: ${value}`)
    .join(' · ');
}

export function slugifySkuToken(value: string): string {
  const cleaned = value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return cleaned.slice(0, 8) || 'VAR';
}

export function getEffectiveVariationPrice(variation: Pick<ProductVariation, 'regularPrice' | 'salePrice'>): number {
  if (
    variation.salePrice !== null &&
    variation.salePrice > 0 &&
    variation.salePrice < variation.regularPrice
  ) {
    return variation.salePrice;
  }
  return variation.regularPrice;
}

export interface ProductPriceSummary {
  minPrice: number;
  maxPrice: number;
  minRegularPrice: number;
  hasSale: boolean;
  isRange: boolean;
  enabledVariationCount: number;
}

export function getProductPriceSummary(
  product: Pick<Product, 'productType' | 'regularPrice' | 'salePrice' | 'variations'>
): ProductPriceSummary {
  const isVariable = getProductType(product) === 'variable';
  const enabledVariations = isVariable
    ? (product.variations ?? []).filter((v) => v.enabled)
    : [];

  if (!isVariable || enabledVariations.length === 0) {
    const onSale =
      product.salePrice !== null &&
      product.salePrice > 0 &&
      product.salePrice < product.regularPrice;
    const effective = onSale ? product.salePrice! : product.regularPrice;
    return {
      minPrice: effective,
      maxPrice: effective,
      minRegularPrice: product.regularPrice,
      hasSale: onSale,
      isRange: false,
      enabledVariationCount: enabledVariations.length,
    };
  }

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  let minRegularPrice = Infinity;
  let hasSale = false;

  for (const v of enabledVariations) {
    const eff = getEffectiveVariationPrice(v);
    if (eff < minPrice) minPrice = eff;
    if (eff > maxPrice) maxPrice = eff;
    if (v.regularPrice < minRegularPrice) minRegularPrice = v.regularPrice;
    if (v.salePrice !== null && v.salePrice > 0 && v.salePrice < v.regularPrice) {
      hasSale = true;
    }
  }

  return {
    minPrice,
    maxPrice,
    minRegularPrice,
    hasSale,
    isRange: minPrice !== maxPrice,
    enabledVariationCount: enabledVariations.length,
  };
}

export function getProductTotalStock(
  product: Pick<Product, 'productType' | 'stockQty' | 'variations'>
): number {
  if (getProductType(product) !== 'variable') {
    return Math.max(0, product.stockQty);
  }
  const variations = product.variations ?? [];
  if (variations.length === 0) {
    return Math.max(0, product.stockQty);
  }
  return variations
    .filter((v) => v.enabled)
    .reduce((sum, v) => sum + Math.max(0, v.stockQty), 0);
}

export function findMatchingVariation(
  product: Pick<Product, 'productType' | 'variations'>,
  selectedAttributes: Record<string, string>
): ProductVariation | null {
  if (getProductType(product) !== 'variable') return null;
  const variations = product.variations ?? [];
  const selectedEntries = Object.entries(selectedAttributes).filter(([, v]) => Boolean(v?.trim()));
  if (selectedEntries.length === 0) return null;

  const targetKey = buildVariationKey(selectedAttributes);
  return (
    variations.find(
      (v) => v.enabled && buildVariationKey(v.attributes) === targetKey
    ) ?? null
  );
}

export function getDefaultVariationSelection(
  product: Pick<Product, 'productType' | 'attributes' | 'variations'>
): Record<string, string> {
  if (getProductType(product) !== 'variable') return {};
  const variations = product.variations ?? [];
  const firstAvailable =
    variations.find((v) => v.enabled && v.stockQty > 0) ??
    variations.find((v) => v.enabled) ??
    variations[0];
  if (firstAvailable) {
    return { ...firstAvailable.attributes };
  }
  const fallback: Record<string, string> = {};
  for (const attr of product.attributes ?? []) {
    if (attr.usedForVariations && attr.values.length > 0) {
      fallback[attr.name] = attr.values[0];
    }
  }
  return fallback;
}

export function generateVariationCombinations(params: {
  attributes: ProductAttribute[];
  existingVariations: ProductVariation[];
  baseSku: string;
  defaultRegularPrice: number;
  defaultSalePrice: number | null;
  defaultStockQty: number;
}): { variations: ProductVariation[]; truncated: boolean } {
  const activeAttrs = params.attributes.filter(
    (a) => a.usedForVariations && a.name.trim() && a.values.length > 0
  );
  if (activeAttrs.length === 0) {
    return { variations: [], truncated: false };
  }

  let combinations: Record<string, string>[] = [{}];
  let truncated = false;

  for (const attr of activeAttrs) {
    const next: Record<string, string>[] = [];
    for (const combo of combinations) {
      for (const val of attr.values) {
        if (next.length >= MAX_GENERATED_VARIATIONS) {
          truncated = true;
          break;
        }
        next.push({ ...combo, [attr.name.trim()]: val });
      }
      if (truncated) break;
    }
    combinations = next;
  }

  const existingByKey = new Map(
    params.existingVariations.map((v) => [buildVariationKey(v.attributes), v])
  );
  const cleanBaseSku = params.baseSku.trim() || 'SKU';
  const safePrice = params.defaultRegularPrice > 0 ? params.defaultRegularPrice : 100;

  const variations: ProductVariation[] = combinations.map((attrs, idx) => {
    const key = buildVariationKey(attrs);
    const existing = existingByKey.get(key);
    if (existing) {
      return { ...existing, attributes: attrs };
    }
    const suffix = Object.values(attrs).map(slugifySkuToken).join('-');
    return {
      id: `var-${Date.now()}-${idx}-${Math.floor(Math.random() * 900 + 100)}`,
      sku: `${cleanBaseSku}-${suffix}`,
      attributes: attrs,
      regularPrice: safePrice,
      salePrice:
        params.defaultSalePrice !== null &&
        params.defaultSalePrice > 0 &&
        params.defaultSalePrice < safePrice
          ? params.defaultSalePrice
          : null,
      stockQty: Math.max(0, params.defaultStockQty),
      enabled: true,
    };
  });

  return { variations, truncated };
}

/**
 * Keeps parent regularPrice, salePrice, and stockQty synced with enabled variations
 * for variable products so catalog sorting, flash sales, and legacy lookups stay accurate.
 */
export function normalizeProductSummaryFields<
  T extends Pick<
    Product,
    'productType' | 'regularPrice' | 'salePrice' | 'stockQty' | 'attributes' | 'variations'
  >
>(product: T): T {
  const type = getProductType(product);
  if (type === 'simple') {
    return {
      ...product,
      productType: 'simple',
      attributes: product.attributes ?? [],
      variations: [],
    };
  }

  const variations = product.variations ?? [];
  const enabled = variations.filter((v) => v.enabled);
  if (enabled.length === 0) {
    return {
      ...product,
      productType: 'variable',
      attributes: product.attributes ?? [],
      variations,
    };
  }

  const summary = getProductPriceSummary({ ...product, productType: 'variable', variations });
  const totalStock = getProductTotalStock({ ...product, productType: 'variable', variations });

  // Representative parent regular/sale price reflects the lowest-priced variation
  const cheapest = enabled.reduce((best, cur) =>
    getEffectiveVariationPrice(cur) < getEffectiveVariationPrice(best) ? cur : best
  );

  return {
    ...product,
    productType: 'variable',
    regularPrice: cheapest.regularPrice || summary.minRegularPrice,
    salePrice:
      cheapest.salePrice !== null &&
      cheapest.salePrice > 0 &&
      cheapest.salePrice < cheapest.regularPrice
        ? cheapest.salePrice
        : null,
    stockQty: totalStock,
    attributes: product.attributes ?? [],
    variations,
  };
}
