import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCatalogAttributeFacets,
  findMatchingVariation,
  formatVariationLabel,
  generateVariationCombinations,
  getAttributeOptionAvailability,
  getDefaultVariationSelection,
  getProductAttributeSummary,
  getProductColorSwatches,
  getProductPriceSummary,
  getProductSizeValues,
  getProductTotalStock,
  inferAttributeDisplayType,
  isLightHexColor,
  normalizeProductSummaryFields,
  parseAttributeValues,
  productMatchesAttributeFilter,
  resolveColorHex,
  selectAttributeWithFallback,
} from './product-variants';
import type { Product, ProductAttribute, ProductVariation } from './types';

test('parseAttributeValues splits commas, pipes, and deduplicates case-insensitively', () => {
  assert.deepEqual(parseAttributeValues('S, M | L, m,  XL ; s'), ['S', 'M', 'L', 'XL']);
});

test('generateVariationCombinations builds Cartesian product and preserves existing variation overrides', () => {
  const attributes: ProductAttribute[] = [
    { id: 'a1', name: 'Size', values: ['S', 'M'], usedForVariations: true },
    { id: 'a2', name: 'Color', values: ['Sand', 'Teal'], usedForVariations: true },
    { id: 'a3', name: 'Material', values: ['Linen'], usedForVariations: false },
  ];

  const existing: ProductVariation[] = [
    {
      id: 'var-existing-1',
      sku: 'CUSTOM-S-SAND',
      attributes: { Size: 'S', Color: 'Sand' },
      regularPrice: 720,
      salePrice: 640,
      stockQty: 9,
      enabled: true,
    },
  ];

  const { variations, truncated } = generateVariationCombinations({
    attributes,
    existingVariations: existing,
    baseSku: 'TUN-01',
    defaultRegularPrice: 550,
    defaultSalePrice: null,
    defaultStockQty: 12,
  });

  assert.equal(truncated, false);
  assert.equal(variations.length, 4);

  const preserved = variations.find(
    (v) => v.attributes.Size === 'S' && v.attributes.Color === 'Sand'
  );
  assert.equal(preserved?.id, 'var-existing-1');
  assert.equal(preserved?.sku, 'CUSTOM-S-SAND');
  assert.equal(preserved?.regularPrice, 720);
  assert.equal(preserved?.salePrice, 640);

  const generated = variations.find(
    (v) => v.attributes.Size === 'M' && v.attributes.Color === 'Teal'
  );
  assert.equal(generated?.sku, 'TUN-01-M-TEAL');
  assert.equal(generated?.regularPrice, 550);
  assert.equal(generated?.stockQty, 12);
});

test('getProductPriceSummary and getProductTotalStock compute ranges and stock across enabled variations', () => {
  const product: Pick<Product, 'productType' | 'regularPrice' | 'salePrice' | 'stockQty' | 'variations' | 'attributes'> = {
    productType: 'variable',
    regularPrice: 500,
    salePrice: null,
    stockQty: 0,
    attributes: [
      { id: 'a1', name: 'Size', values: ['S', 'M', 'L'], usedForVariations: true },
    ],
    variations: [
      { id: 'v1', sku: 'P-S', attributes: { Size: 'S' }, regularPrice: 480, salePrice: 420, stockQty: 5, enabled: true },
      { id: 'v2', sku: 'P-M', attributes: { Size: 'M' }, regularPrice: 560, salePrice: null, stockQty: 8, enabled: true },
      { id: 'v3', sku: 'P-L', attributes: { Size: 'L' }, regularPrice: 900, salePrice: null, stockQty: 20, enabled: false },
    ],
  };

  const summary = getProductPriceSummary(product);
  assert.equal(summary.minPrice, 420);
  assert.equal(summary.maxPrice, 560);
  assert.equal(summary.hasSale, true);
  assert.equal(summary.isRange, true);
  assert.equal(summary.enabledVariationCount, 2);
  assert.equal(getProductTotalStock(product), 13);

  const matched = findMatchingVariation(product, { Size: 'M' });
  assert.equal(matched?.id, 'v2');
  assert.equal(findMatchingVariation(product, { Size: 'L' }), null);
  assert.deepEqual(getDefaultVariationSelection(product), { Size: 'S' });
  assert.equal(formatVariationLabel({ Size: 'M', Color: 'Teal' }), 'Size: M · Color: Teal');

  const normalized = normalizeProductSummaryFields(product);
  assert.equal(normalized.regularPrice, 480);
  assert.equal(normalized.salePrice, 420);
  assert.equal(normalized.stockQty, 13);
});

test('inferAttributeDisplayType, resolveColorHex, and isLightHexColor handle presets and overrides', () => {
  assert.equal(inferAttributeDisplayType({ name: 'Color' }), 'color');
  assert.equal(inferAttributeDisplayType({ name: 'Glaze Finish' }), 'color');
  assert.equal(inferAttributeDisplayType({ name: 'Size' }), 'size');
  assert.equal(inferAttributeDisplayType({ name: 'Volume' }), 'select');
  assert.equal(inferAttributeDisplayType({ name: 'Edition', displayType: 'color' }), 'color');

  assert.equal(resolveColorHex('Sand'), '#D8C5A5');
  assert.equal(resolveColorHex('Sand', { Sand: '#123456' }), '#123456');
  assert.equal(resolveColorHex('Terracotta'), '#B85D3B');

  assert.equal(isLightHexColor('#F5F0E6'), true);
  assert.equal(isLightHexColor('#115E59'), false);
});

test('getAttributeOptionAvailability and selectAttributeWithFallback handle stock and missing combos', () => {
  const product: Pick<Product, 'productType' | 'lowStockThreshold' | 'variations'> = {
    productType: 'variable',
    lowStockThreshold: 3,
    variations: [
      { id: 'v1', sku: 'T-SAND-S', attributes: { Color: 'Sand', Size: 'S' }, regularPrice: 500, salePrice: null, stockQty: 2, enabled: true },
      { id: 'v2', sku: 'T-SAND-M', attributes: { Color: 'Sand', Size: 'M' }, regularPrice: 500, salePrice: null, stockQty: 0, enabled: true },
      { id: 'v3', sku: 'T-TEAL-L', attributes: { Color: 'Teal', Size: 'L' }, regularPrice: 550, salePrice: null, stockQty: 6, enabled: true },
    ],
  };

  const sandS = getAttributeOptionAvailability(product, 'Size', 'S', { Color: 'Sand', Size: 'M' });
  assert.equal(sandS.exists, true);
  assert.equal(sandS.inStock, true);
  assert.equal(sandS.lowStock, true);

  const sandM = getAttributeOptionAvailability(product, 'Size', 'M', { Color: 'Sand', Size: 'S' });
  assert.equal(sandM.exists, true);
  assert.equal(sandM.inStock, false);

  const sandL = getAttributeOptionAvailability(product, 'Size', 'L', { Color: 'Sand', Size: 'S' });
  assert.equal(sandL.exists, false);
  assert.equal(sandL.anyComboExists, true);
  assert.equal(sandL.anyComboInStock, true);

  // Switching to Teal when Size=S does not exist falls back to Teal + L
  const fallback = selectAttributeWithFallback(product, { Color: 'Sand', Size: 'S' }, 'Color', 'Teal');
  assert.deepEqual(fallback, { Color: 'Teal', Size: 'L' });
});

test('getProductColorSwatches, extractCatalogAttributeFacets, and productMatchesAttributeFilter work across catalog', () => {
  const tunic: Pick<Product, 'productType' | 'attributes' | 'variations'> = {
    productType: 'variable',
    attributes: [
      { id: 'a1', name: 'Color', values: ['Sand', 'Teal'], usedForVariations: true, displayType: 'color', swatches: { Sand: '#D8C5A5', Teal: '#115E59' } },
      { id: 'a2', name: 'Size', values: ['XS', 'M', 'L'], usedForVariations: true, displayType: 'size' },
    ],
    variations: [
      { id: 'v1', sku: 'T-1', attributes: { Color: 'Sand', Size: 'M' }, regularPrice: 600, salePrice: null, stockQty: 5, enabled: true },
      { id: 'v2', sku: 'T-2', attributes: { Color: 'Teal', Size: 'L' }, regularPrice: 600, salePrice: null, stockQty: 0, enabled: true },
    ],
  };
  const simple: Pick<Product, 'productType' | 'attributes' | 'variations'> = {
    productType: 'simple',
    attributes: [],
    variations: [],
  };

  const swatches = getProductColorSwatches(tunic);
  assert.equal(swatches.length, 2);
  assert.equal(swatches[0].hex, '#D8C5A5');
  assert.equal(swatches[0].inStock, true);
  assert.equal(swatches[1].inStock, false);

  assert.deepEqual(getProductSizeValues(tunic), ['XS', 'M', 'L']);
  assert.equal(getProductAttributeSummary(tunic), '2 colors · 3 sizes');

  const facets = extractCatalogAttributeFacets([tunic, simple]);
  assert.deepEqual(facets.colors.map((c) => c.value), ['Sand', 'Teal']);
  assert.deepEqual(facets.sizes, ['XS', 'M', 'L']);

  assert.equal(productMatchesAttributeFilter(tunic, { color: 'Sand', size: 'M' }), true);
  assert.equal(productMatchesAttributeFilter(tunic, { color: 'Sand', size: 'L' }), false);
  assert.equal(productMatchesAttributeFilter(simple, { color: 'Sand' }), false);
  assert.equal(productMatchesAttributeFilter(simple, {}), true);
});
