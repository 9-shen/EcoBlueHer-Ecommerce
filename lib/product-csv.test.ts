import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoMapCsvHeaders,
  buildProductsFromCsvImport,
  exportProductsToCsv,
  generateSampleProductsCsv,
  parseCsvText,
  type ProductCsvTargetField,
} from './product-csv';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed';
import type { Product } from './types';

test('parseCsvText handles quoted fields, embedded commas, escaped quotes, and BOM', () => {
  const raw = `\uFEFFName,SKU,"Short description",Price\r\n"Artisan ""Safi"" Bowl",SF-01,"Hand-thrown, cobalt glazed",450\r\n`;
  const { headers, rows } = parseCsvText(raw);
  assert.deepEqual(headers, ['Name', 'SKU', 'Short description', 'Price']);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0], ['Artisan "Safi" Bowl', 'SF-01', 'Hand-thrown, cobalt glazed', '450']);
});

test('autoMapCsvHeaders detects WooCommerce, Shopify, and custom column names', () => {
  const headers = ['Type', 'Variant SKU', 'Product Name', 'Regular price', 'Sale price', 'Qty', 'Parent', 'Attribute 1 name', 'Attribute 1 value(s)', 'Internal Notes'];
  const mapping = autoMapCsvHeaders(headers);
  assert.equal(mapping[0], 'type');
  assert.equal(mapping[1], 'sku');
  assert.equal(mapping[2], 'title');
  assert.equal(mapping[3], 'regularPrice');
  assert.equal(mapping[4], 'salePrice');
  assert.equal(mapping[5], 'stockQty');
  assert.equal(mapping[6], 'parentSku');
  assert.equal(mapping[7], 'attribute1Name');
  assert.equal(mapping[8], 'attribute1Values');
  assert.equal(mapping[9], 'ignore');
});

test('exportProductsToCsv exports simple products plus variable parents and child variation rows', () => {
  const variableProduct: Product = {
    ...SEED_PRODUCTS[0],
    id: 'prod-var-test',
    productType: 'variable',
    sku: 'VAR-100',
    title: 'Atlas Tunic',
    attributes: [
      { id: 'a1', name: 'Size', values: ['S', 'M'], usedForVariations: true },
    ],
    variations: [
      { id: 'v1', sku: 'VAR-100-S', attributes: { Size: 'S' }, regularPrice: 500, salePrice: 450, stockQty: 6, enabled: true },
      { id: 'v2', sku: 'VAR-100-M', attributes: { Size: 'M' }, regularPrice: 550, salePrice: null, stockQty: 4, enabled: true },
    ],
  };

  const { csv, productCount, variationRowCount } = exportProductsToCsv(
    [SEED_PRODUCTS[0], variableProduct],
    SEED_CATEGORIES,
    { includeVariations: true }
  );

  assert.equal(productCount, 2);
  assert.equal(variationRowCount, 2);

  const parsed = parseCsvText(csv);
  assert.equal(parsed.rows.length, 4); // 1 simple + 1 variable + 2 variations
  assert.equal(parsed.rows[0][0], 'simple');
  assert.equal(parsed.rows[1][0], 'variable');
  assert.equal(parsed.rows[2][0], 'variation');
  const parentColIdx = parsed.headers.indexOf('Parent');
  assert.ok(parentColIdx >= 0);
  assert.equal(parsed.rows[2][parentColIdx], 'VAR-100'); // Parent column
  assert.ok(parsed.headers.includes('Wholesale price'));
  assert.ok(parsed.headers.includes('Wholesale min qty'));
});

test('buildProductsFromCsvImport round-trips sample CSV with simple, variable, and variation rows', () => {
  const sampleCsv = generateSampleProductsCsv();
  const { headers, rows } = parseCsvText(sampleCsv);
  const mapping = autoMapCsvHeaders(headers);

  const result = buildProductsFromCsvImport({
    headers,
    rows,
    mapping,
    existingProducts: SEED_PRODUCTS,
    categories: SEED_CATEGORIES,
    updateExistingBySku: true,
  });

  assert.equal(result.createdCount, 2);
  assert.equal(result.updatedCount, 0);
  assert.equal(result.variationsAttached, 3);
  assert.equal(result.skippedRows, 0);

  const simpleProd = result.productsToUpsert.find((p) => p.sku === 'ECO-SIM-201');
  assert.equal(simpleProd?.productType, 'simple');
  assert.equal(simpleProd?.regularPrice, 390);
  assert.equal(simpleProd?.salePrice, 320);

  const varProd = result.productsToUpsert.find((p) => p.sku === 'ECO-VAR-301');
  assert.equal(varProd?.productType, 'variable');
  assert.equal(varProd?.variations?.length, 3);
  assert.equal(varProd?.stockQty, 31); // 10 + 14 + 7
  assert.equal(varProd?.regularPrice, 690);
  assert.equal(varProd?.salePrice, 590);
});

test('buildProductsFromCsvImport supports custom manual column mapping and updates existing SKU', () => {
  const customCsv = [
    'Code,ItemLabel,CostMAD,Inventory',
    `${SEED_PRODUCTS[0].sku},Updated Brass Lantern,999,42`,
    'NEW-CUSTOM-99,Minimalist Ceramic Tray,340,18',
  ].join('\n');

  const { headers, rows } = parseCsvText(customCsv);
  const customMapping: Record<number, ProductCsvTargetField> = {
    0: 'sku',
    1: 'title',
    2: 'regularPrice',
    3: 'stockQty',
  };

  const result = buildProductsFromCsvImport({
    headers,
    rows,
    mapping: customMapping,
    existingProducts: SEED_PRODUCTS,
    categories: SEED_CATEGORIES,
    updateExistingBySku: true,
  });

  assert.equal(result.updatedCount, 1);
  assert.equal(result.createdCount, 1);
  const updated = result.productsToUpsert.find((p) => p.sku === SEED_PRODUCTS[0].sku);
  assert.equal(updated?.id, SEED_PRODUCTS[0].id);
  assert.equal(updated?.title, 'Updated Brass Lantern');
  assert.equal(updated?.regularPrice, 999);
  assert.equal(updated?.stockQty, 42);
});
