import type {
  Product,
  ProductAttribute,
  ProductAttributeDisplayType,
  ProductType,
  ProductVariation,
} from './types';

export const MAX_GENERATED_VARIATIONS = 64;

export const COLOR_SWATCH_PALETTE: Record<string, string> = {
  sand: '#D8C5A5',
  ivory: '#F5F0E6',
  cream: '#EFE7D8',
  ecru: '#E6DEC8',
  white: '#F8FAFC',
  bone: '#EAE3D2',
  beige: '#D9C8B2',
  oat: '#DFD3C3',
  linen: '#E8DFCF',
  teal: '#115E59',
  'atlas teal': '#115E59',
  emerald: '#047857',
  sage: '#7A8F7C',
  'mineral sage': '#7A8F7C',
  olive: '#5F6F4E',
  forest: '#1B4332',
  mint: '#99C2B5',
  obsidian: '#18181B',
  black: '#111827',
  charcoal: '#334155',
  onyx: '#1C1917',
  slate: '#475569',
  stone: '#A8A29E',
  silver: '#CBD5E1',
  terracotta: '#B85D3B',
  ochre: '#C58B32',
  saffron: '#D49A2A',
  amber: '#B45309',
  cognac: '#8B4513',
  camel: '#C19A6B',
  clay: '#A65E46',
  rust: '#9A3412',
  copper: '#B87333',
  bronze: '#8C6239',
  gold: '#C9A227',
  brass: '#B89643',
  indigo: '#2E3A6B',
  cobalt: '#1E40AF',
  navy: '#1E293B',
  majorelle: '#2242A8',
  azure: '#2563EB',
  sky: '#7DD3FC',
  burgundy: '#6B1D2F',
  wine: '#722F37',
  crimson: '#991B1B',
  rose: '#C97A82',
  blush: '#E8C2C2',
  plum: '#581C4F',
  espresso: '#3B2820',
  walnut: '#5C4033',
  mahogany: '#4A2511',
  'raw clay': '#B67B5B',
  'cobalt glaze': '#1D4ED8',
  'desert sand': '#D8C3A5',
  'atlas emerald': '#0F766E',
  'saffron ochre': '#C88A2B',
  'midnight indigo': '#1E293B',
};

export function isValidHexColor(hex?: string | null): boolean {
  if (!hex) return false;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

function expandHex(hex: string): string {
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return clean;
}

export function inferAttributeDisplayType(
  attr: Pick<ProductAttribute, 'name' | 'displayType'>
): ProductAttributeDisplayType {
  if (attr.displayType) return attr.displayType;
  const n = attr.name.trim().toLowerCase();
  if (
    n.includes('color') ||
    n.includes('colour') ||
    n.includes('finish') ||
    n.includes('glaze') ||
    n.includes('shade') ||
    n.includes('tone')
  ) {
    return 'color';
  }
  if (
    n.includes('size') ||
    n.includes('height') ||
    n.includes('dimension') ||
    n.includes('fit') ||
    n.includes('length')
  ) {
    return 'size';
  }
  return 'select';
}

export function resolveColorHex(
  value: string,
  customSwatches?: Record<string, string>
): string {
  const trimmed = value.trim();
  if (customSwatches) {
    if (isValidHexColor(customSwatches[trimmed])) {
      return expandHex(customSwatches[trimmed]);
    }
    const lowerTarget = trimmed.toLowerCase();
    for (const [key, hex] of Object.entries(customSwatches)) {
      if (key.trim().toLowerCase() === lowerTarget && isValidHexColor(hex)) {
        return expandHex(hex);
      }
    }
  }
  const normalized = trimmed.toLowerCase();
  if (COLOR_SWATCH_PALETTE[normalized]) {
    return COLOR_SWATCH_PALETTE[normalized];
  }
  for (const [token, hex] of Object.entries(COLOR_SWATCH_PALETTE)) {
    if (normalized.includes(token)) {
      return hex;
    }
  }
  // Deterministic muted editorial fallback based on string hash
  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  const fallbacks = ['#64748B', '#0F766E', '#8B5E3C', '#475569', '#9A6B4C', '#3F6212'];
  return fallbacks[hash % fallbacks.length];
}

export function isLightHexColor(hex: string): boolean {
  if (!isValidHexColor(hex)) return false;
  const full = expandHex(hex).slice(1);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.72;
}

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

export interface AttributeOptionAvailability {
  exists: boolean;
  inStock: boolean;
  stockQty: number;
  lowStock: boolean;
  anyComboExists: boolean;
  anyComboInStock: boolean;
}

function getAttrValueCaseInsensitive(
  attributes: Record<string, string>,
  attrName: string
): string | undefined {
  if (attrName in attributes) return attributes[attrName];
  const lower = attrName.trim().toLowerCase();
  for (const [k, v] of Object.entries(attributes)) {
    if (k.trim().toLowerCase() === lower) return v;
  }
  return undefined;
}

export function getAttributeOptionAvailability(
  product: Pick<Product, 'productType' | 'variations' | 'lowStockThreshold'>,
  attrName: string,
  optionValue: string,
  currentSelection: Record<string, string>
): AttributeOptionAvailability {
  const enabledVariations = (product.variations ?? []).filter((v) => v.enabled);
  const candidate = { ...currentSelection, [attrName]: optionValue };
  const exact = findMatchingVariation(product, candidate);

  const normalizedVal = optionValue.trim().toLowerCase();
  const matchingAny = enabledVariations.filter((v) => {
    const val = getAttrValueCaseInsensitive(v.attributes, attrName);
    return val?.trim().toLowerCase() === normalizedVal;
  });

  const anyComboExists = matchingAny.length > 0;
  const anyComboInStock = matchingAny.some((v) => v.stockQty > 0);

  if (!exact) {
    return {
      exists: false,
      inStock: false,
      stockQty: 0,
      lowStock: false,
      anyComboExists,
      anyComboInStock,
    };
  }

  const threshold = Math.max(1, product.lowStockThreshold ?? 3);
  return {
    exists: true,
    inStock: exact.stockQty > 0,
    stockQty: exact.stockQty,
    lowStock: exact.stockQty > 0 && exact.stockQty <= threshold,
    anyComboExists,
    anyComboInStock,
  };
}

export function selectAttributeWithFallback(
  product: Pick<Product, 'productType' | 'variations'>,
  currentSelection: Record<string, string>,
  attrName: string,
  optionValue: string
): Record<string, string> {
  const candidate = { ...currentSelection, [attrName]: optionValue };
  const exact = findMatchingVariation(product, candidate);
  if (exact) {
    return { ...exact.attributes };
  }

  const enabledVariations = (product.variations ?? []).filter((v) => v.enabled);
  const normalizedVal = optionValue.trim().toLowerCase();
  const matching = enabledVariations.filter((v) => {
    const val = getAttrValueCaseInsensitive(v.attributes, attrName);
    return val?.trim().toLowerCase() === normalizedVal;
  });

  if (matching.length === 0) {
    return candidate;
  }

  // Prefer in-stock variation that shares the most attributes with currentSelection
  const score = (v: ProductVariation): number => {
    let pts = v.stockQty > 0 ? 100 : 0;
    for (const [k, selVal] of Object.entries(currentSelection)) {
      if (k.trim().toLowerCase() === attrName.trim().toLowerCase()) continue;
      const vVal = getAttrValueCaseInsensitive(v.attributes, k);
      if (vVal && vVal.trim().toLowerCase() === selVal.trim().toLowerCase()) {
        pts += 10;
      }
    }
    return pts;
  };

  const best = [...matching].sort((a, b) => score(b) - score(a))[0];
  return { ...best.attributes };
}

export interface ProductColorSwatch {
  attributeName: string;
  value: string;
  hex: string;
  inStock: boolean;
}

export function getProductColorSwatches(
  product: Pick<Product, 'productType' | 'attributes' | 'variations'>
): ProductColorSwatch[] {
  if (getProductType(product) !== 'variable') return [];
  const colorAttr = (product.attributes ?? []).find(
    (a) => a.usedForVariations && inferAttributeDisplayType(a) === 'color' && a.values.length > 0
  );
  if (!colorAttr) return [];

  const enabledVariations = (product.variations ?? []).filter((v) => v.enabled);
  return colorAttr.values.map((val) => {
    const lower = val.trim().toLowerCase();
    const matching = enabledVariations.filter((v) => {
      const vVal = getAttrValueCaseInsensitive(v.attributes, colorAttr.name);
      return vVal?.trim().toLowerCase() === lower;
    });
    const inStock =
      enabledVariations.length === 0 ? true : matching.some((v) => v.stockQty > 0);
    return {
      attributeName: colorAttr.name,
      value: val,
      hex: resolveColorHex(val, colorAttr.swatches),
      inStock,
    };
  });
}

export function getProductSizeValues(
  product: Pick<Product, 'productType' | 'attributes'>
): string[] {
  if (getProductType(product) !== 'variable') return [];
  const sizeAttr = (product.attributes ?? []).find(
    (a) => a.usedForVariations && inferAttributeDisplayType(a) === 'size' && a.values.length > 0
  );
  return sizeAttr ? [...sizeAttr.values] : [];
}

export function getProductAttributeSummary(
  product: Pick<Product, 'productType' | 'attributes' | 'variations'>
): string {
  if (getProductType(product) !== 'variable') return '';
  const activeAttrs = (product.attributes ?? []).filter(
    (a) => a.usedForVariations && a.values.length > 0
  );
  if (activeAttrs.length === 0) {
    const count = (product.variations ?? []).filter((v) => v.enabled).length;
    return count > 0 ? `${count} options` : '';
  }

  const parts: string[] = [];
  for (const attr of activeAttrs) {
    const style = inferAttributeDisplayType(attr);
    const count = attr.values.length;
    if (style === 'color') {
      parts.push(`${count} ${count === 1 ? 'color' : 'colors'}`);
    } else if (style === 'size') {
      parts.push(`${count} ${count === 1 ? 'size' : 'sizes'}`);
    } else {
      parts.push(`${count} ${attr.name.toLowerCase()}`);
    }
  }
  return parts.join(' · ');
}

export interface CatalogAttributeFacets {
  colors: Array<{ value: string; hex: string }>;
  sizes: string[];
}

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

function sortSizeValues(values: string[]): string[] {
  return [...values].sort((a, b) => {
    const idxA = SIZE_ORDER.indexOf(a.trim().toUpperCase());
    const idxB = SIZE_ORDER.indexOf(b.trim().toUpperCase());
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    const numA = parseFloat(a.replace(/[^0-9.]/g, ''));
    const numB = parseFloat(b.replace(/[^0-9.]/g, ''));
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numA - numB;
    }
    return a.localeCompare(b);
  });
}

export function extractCatalogAttributeFacets(
  products: Array<Pick<Product, 'productType' | 'attributes' | 'variations'>>
): CatalogAttributeFacets {
  const colorMap = new Map<string, { value: string; hex: string }>();
  const sizeMap = new Map<string, string>();

  for (const product of products) {
    if (getProductType(product) !== 'variable') continue;
    for (const swatch of getProductColorSwatches(product)) {
      const key = swatch.value.trim().toLowerCase();
      if (!colorMap.has(key)) {
        colorMap.set(key, { value: swatch.value, hex: swatch.hex });
      }
    }
    for (const size of getProductSizeValues(product)) {
      const key = size.trim().toLowerCase();
      if (!sizeMap.has(key)) {
        sizeMap.set(key, size);
      }
    }
  }

  return {
    colors: Array.from(colorMap.values()).sort((a, b) => a.value.localeCompare(b.value)),
    sizes: sortSizeValues(Array.from(sizeMap.values())),
  };
}

export function productMatchesAttributeFilter(
  product: Pick<Product, 'productType' | 'attributes' | 'variations'>,
  filters: { color?: string; size?: string }
): boolean {
  const colorFilter = filters.color?.trim().toLowerCase();
  const sizeFilter = filters.size?.trim().toLowerCase();
  if (!colorFilter && !sizeFilter) return true;
  if (getProductType(product) !== 'variable') return false;

  const colorAttr = (product.attributes ?? []).find(
    (a) => a.usedForVariations && inferAttributeDisplayType(a) === 'color'
  );
  const sizeAttr = (product.attributes ?? []).find(
    (a) => a.usedForVariations && inferAttributeDisplayType(a) === 'size'
  );

  if (colorFilter && !colorAttr) return false;
  if (sizeFilter && !sizeAttr) return false;

  const enabledVariations = (product.variations ?? []).filter((v) => v.enabled);
  if (enabledVariations.length > 0) {
    return enabledVariations.some((v) => {
      const matchesColor = !colorFilter
        ? true
        : getAttrValueCaseInsensitive(v.attributes, colorAttr!.name)?.trim().toLowerCase() ===
          colorFilter;
      const matchesSize = !sizeFilter
        ? true
        : getAttrValueCaseInsensitive(v.attributes, sizeAttr!.name)?.trim().toLowerCase() ===
          sizeFilter;
      return matchesColor && matchesSize;
    });
  }

  const colorOk = !colorFilter
    ? true
    : (colorAttr?.values ?? []).some((v) => v.trim().toLowerCase() === colorFilter);
  const sizeOk = !sizeFilter
    ? true
    : (sizeAttr?.values ?? []).some((v) => v.trim().toLowerCase() === sizeFilter);
  return colorOk && sizeOk;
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
