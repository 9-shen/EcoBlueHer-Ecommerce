import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findMatchingVariation,
  formatVariationLabel,
  generateVariationCombinations,
  getDefaultVariationSelection,
  getProductPriceSummary,
  getProductTotalStock,
  normalizeProductSummaryFields,
  parseAttributeValues,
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
