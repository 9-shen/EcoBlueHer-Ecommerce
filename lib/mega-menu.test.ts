import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SHOP_MEGA_MENU,
  getMegaMenuGridClass,
  mergeShopMegaMenuConfig,
  reorderStringIds,
  resolveMegaMenuCategories,
  sanitizePromoHref,
} from './mega-menu';
import type { Category, Product } from './types';

const SAMPLE_CATEGORIES: Category[] = [
  {
    id: 'cat-default',
    parentId: null,
    name: 'Default',
    slug: 'default',
    description: 'Fallback category',
    sortOrder: 0,
    visible: true,
    isDefault: true,
  },
  {
    id: 'cat-1',
    parentId: null,
    name: 'Natural & Products',
    slug: 'natural-and-products',
    description: 'Botanical care',
    featuredImage: '/images/product_argan_elixir_1796159224674.jpg',
    sortOrder: 1,
    visible: true,
  },
  {
    id: 'cat-2',
    parentId: null,
    name: 'Kitchen',
    slug: 'kitchen',
    description: 'Stoneware & tableware',
    sortOrder: 2,
    visible: true,
  },
  {
    id: 'cat-2-sub',
    parentId: 'cat-2',
    name: 'Vases',
    slug: 'vases',
    description: 'Ceramic vases',
    sortOrder: 1,
    visible: true,
  },
  {
    id: 'cat-hidden',
    parentId: null,
    name: 'Hidden Line',
    slug: 'hidden-line',
    description: 'Not visible',
    sortOrder: 3,
    visible: false,
  },
];

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p-1',
    title: 'Argan Elixir',
    slug: 'argan-elixir',
    shortDescription: '',
    longDescription: '',
    sku: 'SKU-1',
    regularPrice: 300,
    salePrice: null,
    stockQty: 10,
    lowStockThreshold: 2,
    featuredImage: '/images/product_argan_elixir_1796159224674.jpg',
    galleryImages: [],
    categoryIds: ['cat-1'],
    tags: [],
    weightKg: 0.5,
    dimensions: '10x10',
    status: 'published',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'p-2',
    title: 'Ceramic Vase',
    slug: 'ceramic-vase',
    shortDescription: '',
    longDescription: '',
    sku: 'SKU-2',
    regularPrice: 450,
    salePrice: null,
    stockQty: 8,
    lowStockThreshold: 2,
    featuredImage: '/images/product_zellige_vase_1796159225605.jpg',
    galleryImages: [],
    categoryIds: ['cat-2-sub'],
    tags: [],
    weightKg: 1.2,
    dimensions: '20x20',
    status: 'published',
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'p-draft',
    title: 'Draft Piece',
    slug: 'draft-piece',
    shortDescription: '',
    longDescription: '',
    sku: 'SKU-3',
    regularPrice: 120,
    salePrice: null,
    stockQty: 5,
    lowStockThreshold: 1,
    featuredImage: '/images/product_oud_candle_1796159227161.jpg',
    galleryImages: [],
    categoryIds: ['cat-1'],
    tags: [],
    weightKg: 0.4,
    dimensions: '10x10',
    status: 'draft',
    createdAt: '2026-01-01T00:00:00Z',
  },
];

test('mergeShopMegaMenuConfig preserves defaults and clamps invalid values', () => {
  const merged = mergeShopMegaMenuConfig({
    heading: '  Curated Collections  ',
    columns: 99 as unknown as 3,
    maxCategories: 100,
    categorySelectionMode: 'custom',
    selectedCategoryIds: ['cat-1', 'cat-1', ''],
  });
  assert.equal(merged.heading, 'Curated Collections');
  assert.equal(merged.columns, DEFAULT_SHOP_MEGA_MENU.columns);
  assert.equal(merged.maxCategories, 16);
  assert.deepEqual(merged.selectedCategoryIds, ['cat-1']);
});

test('sanitizePromoHref allows safe internal and http(s) URLs only', () => {
  assert.equal(sanitizePromoHref('/shop?category=kitchen'), '/shop?category=kitchen');
  assert.equal(sanitizePromoHref('https://example.com/promo'), 'https://example.com/promo');
  assert.equal(sanitizePromoHref('javascript:alert(1)'), '/shop');
  assert.equal(sanitizePromoHref('//evil.example/x'), '/shop');
  assert.equal(sanitizePromoHref(''), '/shop');
});

test('resolveMegaMenuCategories excludes fallback Default in auto mode and computes counts & thumbnails', () => {
  const resolved = resolveMegaMenuCategories(
    SAMPLE_CATEGORIES,
    SAMPLE_PRODUCTS,
    DEFAULT_SHOP_MEGA_MENU
  );
  assert.equal(resolved.length, 2);
  assert.equal(resolved[0].category.id, 'cat-1');
  assert.equal(resolved[0].productCount, 1); // draft excluded
  assert.equal(resolved[1].category.id, 'cat-2');
  assert.equal(resolved[1].subcategories.length, 1);
  assert.equal(resolved[1].productCount, 1); // includes subcategory published product
  assert.equal(resolved[1].thumbnail, '/images/product_zellige_vase_1796159225605.jpg');
});

test('resolveMegaMenuCategories respects custom category order and falls back when empty', () => {
  const custom = mergeShopMegaMenuConfig({
    categorySelectionMode: 'custom',
    selectedCategoryIds: ['cat-2', 'cat-1'],
  });
  const resolved = resolveMegaMenuCategories(SAMPLE_CATEGORIES, SAMPLE_PRODUCTS, custom);
  assert.deepEqual(
    resolved.map((r) => r.category.id),
    ['cat-2', 'cat-1']
  );

  const emptyCustom = mergeShopMegaMenuConfig({
    categorySelectionMode: 'custom',
    selectedCategoryIds: ['nonexistent'],
  });
  const fallback = resolveMegaMenuCategories(SAMPLE_CATEGORIES, SAMPLE_PRODUCTS, emptyCustom);
  assert.equal(fallback.length, 2);
});

test('getMegaMenuGridClass and reorderStringIds behave predictably', () => {
  assert.match(getMegaMenuGridClass(2), /sm:grid-cols-2/);
  assert.match(getMegaMenuGridClass(4), /lg:grid-cols-4/);
  assert.deepEqual(reorderStringIds(['a', 'b', 'c'], 'b', 'up'), ['b', 'a', 'c']);
  assert.deepEqual(reorderStringIds(['a', 'b', 'c'], 'a', 'up'), ['a', 'b', 'c']);
  assert.deepEqual(reorderStringIds(['a', 'b', 'c'], 'b', 'down'), ['a', 'c', 'b']);
});
