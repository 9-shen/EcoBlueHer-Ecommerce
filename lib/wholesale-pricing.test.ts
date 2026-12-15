import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAffiliatePayoutPreview,
  DEFAULT_WHOLESALE_MIN_ORDER_QTY,
  evaluateWholesaleCart,
  filterWholesaleProducts,
  getWholesaleCarouselCategories,
  getWholesaleCategoryDirectory,
  getWholesalePriceSummary,
  getWholesaleUnitPrice,
  isWholesaleEligibleProduct,
  paginateWholesaleProducts,
  validateWholesaleOrder,
  WHOLESALE_CAROUSEL_MAX,
  WHOLESALE_CAROUSEL_VISIBLE,
  WHOLESALE_PAGE_SIZE,
} from './wholesale-pricing';
import type { Category, Product } from './types';

const TEST_CATEGORIES: Category[] = [
  { id: 'cat-default', parentId: null, name: 'Default', slug: 'default', description: '', sortOrder: 0, visible: true, isDefault: true },
  { id: 'cat-nat', parentId: null, name: 'Natural & products', slug: 'natural', description: '', sortOrder: 1, visible: true },
  { id: 'cat-sub', parentId: 'cat-nat', name: 'Oils', slug: 'oils', description: '', sortOrder: 2, visible: true },
  { id: 'cat-clo', parentId: null, name: 'Clothing', slug: 'clothing', description: '', sortOrder: 3, visible: true },
];

const SIMPLE_WS_PRODUCT: Product = {
  id: 'p-1',
  productType: 'simple',
  title: 'Organic Argan Serum',
  slug: 'organic-argan-serum',
  shortDescription: 'Cold-pressed serum',
  longDescription: 'Full details',
  sku: 'WS-001',
  regularPrice: 500,
  salePrice: 450,
  wholesalePrice: 280,
  wholesaleMinQty: 5,
  stockQty: 25,
  lowStockThreshold: 5,
  featuredImage: '/images/product_argan_elixir_1796159224674.jpg',
  galleryImages: [],
  categoryIds: ['cat-sub'],
  tags: [],
  weightKg: 0.3,
  dimensions: '5x5x12cm',
  status: 'published',
  createdAt: '2026-10-01T00:00:00Z',
};

const RETAIL_ONLY_PRODUCT: Product = {
  ...SIMPLE_WS_PRODUCT,
  id: 'p-2',
  title: 'Retail Only Lamp',
  sku: 'RET-002',
  wholesalePrice: null,
  categoryIds: ['cat-clo'],
};

const VARIABLE_WS_PRODUCT: Product = {
  ...SIMPLE_WS_PRODUCT,
  id: 'p-3',
  productType: 'variable',
  title: 'Atlas Linen Tunic',
  sku: 'VAR-003',
  regularPrice: 600,
  salePrice: null,
  wholesalePrice: 360,
  wholesaleMinQty: 5,
  stockQty: 18,
  categoryIds: ['cat-clo'],
  attributes: [{ id: 'a1', name: 'Size', values: ['S', 'M'], usedForVariations: true }],
  variations: [
    {
      id: 'v-s',
      sku: 'VAR-003-S',
      attributes: { Size: 'S' },
      regularPrice: 580,
      salePrice: 520,
      wholesalePrice: 340,
      stockQty: 10,
      enabled: true,
    },
    {
      id: 'v-m',
      sku: 'VAR-003-M',
      attributes: { Size: 'M' },
      regularPrice: 620,
      salePrice: null,
      wholesalePrice: null, // falls back to parent wholesalePrice (360)
      stockQty: 8,
      enabled: true,
    },
  ],
};

test('calculateAffiliatePayoutPreview computes store default, percentage, and fixed MAD payouts', () => {
  const def = calculateAffiliatePayoutPreview({
    basePrice: 500,
    mode: 'default',
    value: null,
    storeDefaultRate: 8,
  });
  assert.equal(def.payoutPerUnit, 40);
  assert.equal(def.effectivePercent, 8);

  const pct = calculateAffiliatePayoutPreview({
    basePrice: 450,
    mode: 'percentage',
    value: 12,
    storeDefaultRate: 8,
  });
  assert.equal(pct.payoutPerUnit, 54);
  assert.equal(pct.effectivePercent, 12);

  const fixed = calculateAffiliatePayoutPreview({
    basePrice: 500,
    mode: 'fixed',
    value: 75,
    storeDefaultRate: 8,
  });
  assert.equal(fixed.payoutPerUnit, 75);
  assert.equal(fixed.effectivePercent, 15);

  const defFixed = calculateAffiliatePayoutPreview({
    basePrice: 500,
    mode: 'default',
    value: null,
    storeDefaultRate: 40,
    storeDefaultType: 'fixed',
  });
  assert.equal(defFixed.payoutPerUnit, 40);
  assert.equal(defFixed.effectivePercent, 8);
  assert.equal(defFixed.label, 'Store default (40 MAD / unit)');
});

test('getWholesaleUnitPrice and getWholesalePriceSummary resolve simple and variable wholesale tiers', () => {
  assert.equal(isWholesaleEligibleProduct(SIMPLE_WS_PRODUCT), true);
  assert.equal(isWholesaleEligibleProduct(RETAIL_ONLY_PRODUCT), false);
  assert.equal(getWholesaleUnitPrice(SIMPLE_WS_PRODUCT), 280);
  assert.equal(getWholesaleUnitPrice(VARIABLE_WS_PRODUCT, 'v-s'), 340);
  assert.equal(getWholesaleUnitPrice(VARIABLE_WS_PRODUCT, 'v-m'), 360);

  const varSummary = getWholesalePriceSummary(VARIABLE_WS_PRODUCT);
  assert.ok(varSummary);
  assert.equal(varSummary.minWholesalePrice, 340);
  assert.equal(varSummary.maxWholesalePrice, 360);
  assert.equal(varSummary.isRange, true);
  assert.equal(varSummary.minQty, 5);
});

test('filterWholesaleProducts filters by parent category ancestry and search query', () => {
  const products = [SIMPLE_WS_PRODUCT, RETAIL_ONLY_PRODUCT, VARIABLE_WS_PRODUCT];

  const allWs = filterWholesaleProducts(products, TEST_CATEGORIES, {});
  assert.equal(allWs.length, 2);

  // Parent category 'cat-nat' should match product assigned to child 'cat-sub'
  const byParent = filterWholesaleProducts(products, TEST_CATEGORIES, { categoryId: 'cat-nat' });
  assert.deepEqual(
    byParent.map((p) => p.id),
    ['p-1']
  );

  const bySearch = filterWholesaleProducts(products, TEST_CATEGORIES, { search: 'VAR-003-S' });
  assert.deepEqual(
    bySearch.map((p) => p.id),
    ['p-3']
  );
});

test('evaluateWholesaleCart and validateWholesaleOrder strictly enforce minimum 5 products total across mixed items', () => {
  const products = [SIMPLE_WS_PRODUCT, VARIABLE_WS_PRODUCT];

  // 4 total items across 2 products -> must fail minimum 5 rule
  const underMin = validateWholesaleOrder(
    [
      { productId: 'p-1', quantity: 2 },
      { productId: 'p-3', variationId: 'v-s', quantity: 2 },
    ],
    products,
    DEFAULT_WHOLESALE_MIN_ORDER_QTY
  );
  assert.equal(underMin.ok, false);
  assert.equal(underMin.summary.totalUnits, 4);
  assert.equal(underMin.summary.remainingToUnlock, 1);
  assert.equal(underMin.summary.meetsMinimum, false);

  // 5 total items across 2 products -> unlocks wholesale checkout!
  const atMin = validateWholesaleOrder(
    [
      { productId: 'p-1', quantity: 3 },
      { productId: 'p-3', variationId: 'v-s', quantity: 2 },
    ],
    products,
    DEFAULT_WHOLESALE_MIN_ORDER_QTY
  );
  assert.equal(atMin.ok, true);
  assert.equal(atMin.summary.totalUnits, 5);
  assert.equal(atMin.summary.remainingToUnlock, 0);
  // 3 * 280 + 2 * 340 = 840 + 680 = 1520 MAD wholesale
  assert.equal(atMin.summary.wholesaleSubtotal, 1520);
  // 3 * 450 + 2 * 520 = 1350 + 1040 = 2390 MAD retail
  assert.equal(atMin.summary.retailSubtotal, 2390);
  assert.equal(atMin.summary.totalSavings, 870);

  // Over stock check
  const summaryCheck = evaluateWholesaleCart(
    [{ productId: 'p-3', variationId: 'v-s', quantity: 12 }],
    products
  );
  assert.equal(summaryCheck.meetsMinimum, true);
  const overStock = validateWholesaleOrder(
    [{ productId: 'p-3', variationId: 'v-s', quantity: 12 }],
    products
  );
  assert.equal(overStock.ok, false);
});

test('paginateWholesaleProducts slices 6 items per page and clamps out-of-range pages', () => {
  assert.equal(WHOLESALE_PAGE_SIZE, 6);
  const sample = Array.from({ length: 13 }, (_, idx) => `item-${idx + 1}`);

  const page1 = paginateWholesaleProducts(sample, 1);
  assert.equal(page1.items.length, 6);
  assert.deepEqual(page1.items, ['item-1', 'item-2', 'item-3', 'item-4', 'item-5', 'item-6']);
  assert.equal(page1.currentPage, 1);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.startIndex, 1);
  assert.equal(page1.endIndex, 6);
  assert.equal(page1.hasPrev, false);
  assert.equal(page1.hasNext, true);

  const page2 = paginateWholesaleProducts(sample, 2);
  assert.equal(page2.items.length, 6);
  assert.equal(page2.startIndex, 7);
  assert.equal(page2.endIndex, 12);
  assert.equal(page2.hasPrev, true);
  assert.equal(page2.hasNext, true);

  const clampedHigh = paginateWholesaleProducts(sample, 99);
  assert.equal(clampedHigh.currentPage, 3);
  assert.deepEqual(clampedHigh.items, ['item-13']);
  assert.equal(clampedHigh.startIndex, 13);
  assert.equal(clampedHigh.endIndex, 13);
  assert.equal(clampedHigh.hasNext, false);

  const empty = paginateWholesaleProducts([], 2);
  assert.equal(empty.currentPage, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.startIndex, 0);
  assert.equal(empty.endIndex, 0);
  assert.deepEqual(empty.items, []);
});

test('filterWholesaleProducts matches category names and variation attributes, and carousel caps at 10', () => {
  const products = [SIMPLE_WS_PRODUCT, VARIABLE_WS_PRODUCT];

  // Search by parent category name ('Natural') matches product in sub-category 'cat-sub'
  const byCategoryName = filterWholesaleProducts(products, TEST_CATEGORIES, { search: 'Natural' });
  assert.deepEqual(
    byCategoryName.map((p) => p.id),
    ['p-1']
  );

  // Search by category name ('Clothing') matches variable product
  const byClothing = filterWholesaleProducts(products, TEST_CATEGORIES, { search: 'Clothing' });
  assert.deepEqual(
    byClothing.map((p) => p.id),
    ['p-3']
  );

  // Carousel directory prioritizes populated categories and caps at 10
  const manyCategories: Category[] = [
    ...TEST_CATEGORIES,
    ...Array.from({ length: 12 }, (_, idx) => ({
      id: `cat-extra-${idx}`,
      parentId: null,
      name: `Category ${idx + 1}`,
      slug: `category-${idx + 1}`,
      description: '',
      sortOrder: idx + 10,
      visible: true,
    })),
  ];

  assert.equal(WHOLESALE_CAROUSEL_VISIBLE, 5);
  assert.equal(WHOLESALE_CAROUSEL_MAX, 10);

  const directory = getWholesaleCategoryDirectory(manyCategories, products);
  assert.equal(directory.length, 15); // 16 total minus Default
  assert.ok(directory[0].productCount > 0);

  const carousel = getWholesaleCarouselCategories(manyCategories, products);
  assert.equal(carousel.length, 10);
});

test('validateWholesaleOrder respects custom minimum quantities such as 3 or 4 items', () => {
  const products = [SIMPLE_WS_PRODUCT, VARIABLE_WS_PRODUCT];

  // With minTotalUnits = 3, 3 items unlocks checkout while 2 does not
  const twoOfThree = validateWholesaleOrder([{ productId: 'p-1', quantity: 2 }], products, 3);
  assert.equal(twoOfThree.ok, false);
  assert.equal(twoOfThree.summary.minTotalUnits, 3);
  assert.equal(twoOfThree.summary.remainingToUnlock, 1);

  const threeOfThree = validateWholesaleOrder(
    [
      { productId: 'p-1', quantity: 2 },
      { productId: 'p-3', variationId: 'v-s', quantity: 1 },
    ],
    products,
    3
  );
  assert.equal(threeOfThree.ok, true);
  assert.equal(threeOfThree.summary.totalUnits, 3);
  assert.equal(threeOfThree.summary.meetsMinimum, true);

  // With minTotalUnits = 4, 3 items is blocked and 4 unlocks
  const threeOfFour = validateWholesaleOrder([{ productId: 'p-1', quantity: 3 }], products, 4);
  assert.equal(threeOfFour.ok, false);
  assert.equal(threeOfFour.summary.remainingToUnlock, 1);

  const fourOfFour = validateWholesaleOrder([{ productId: 'p-1', quantity: 4 }], products, 4);
  assert.equal(fourOfFour.ok, true);
});

