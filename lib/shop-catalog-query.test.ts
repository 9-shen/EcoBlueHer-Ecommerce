import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShopQueryString,
  DEFAULT_SHOP_PAGE_SIZE,
  MAX_SHOP_PAGE_SIZE,
  normalizeShopCatalogQuery,
  parseShopSearchParams,
  queryShopCatalog,
} from './shop-catalog-query';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed';
import type { Product } from './types';

test('queryShopCatalog paginates published products cleanly and clamps out-of-range pages', () => {
  const page1 = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, {
    page: 1,
    pageSize: 12,
  });

  const publishedCount = SEED_PRODUCTS.filter((p) => p.status === 'published').length;
  assert.equal(page1.totalItems, publishedCount);
  assert.equal(page1.items.length, 12);
  assert.equal(page1.page, 1);
  assert.equal(page1.startIndex, 1);
  assert.equal(page1.endIndex, 12);
  assert.equal(page1.hasPrev, false);
  assert.equal(page1.hasNext, publishedCount > 12);

  const page2 = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, {
    page: 2,
    pageSize: 12,
  });
  assert.equal(page2.page, 2);
  assert.equal(page2.startIndex, 13);
  assert.equal(page2.hasPrev, true);
  assert.notEqual(page2.items[0]?.id, page1.items[0]?.id);

  // Clamping page above totalPages returns last valid page
  const clamped = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, {
    page: 999,
    pageSize: 12,
  });
  assert.equal(clamped.page, clamped.totalPages);
  assert.equal(clamped.hasNext, false);
});

test('queryShopCatalog excludes draft and private products strictly', () => {
  const draftProduct: Product = {
    ...SEED_PRODUCTS[0],
    id: 'prod-secret-draft',
    title: 'Internal Draft Secret Piece',
    sku: 'SECRET-DRAFT-01',
    status: 'draft',
  };
  const privateProduct: Product = {
    ...SEED_PRODUCTS[0],
    id: 'prod-secret-private',
    title: 'Private Unpublished Piece',
    sku: 'SECRET-PRIV-01',
    status: 'private',
  };

  const res = queryShopCatalog(
    [draftProduct, privateProduct, ...SEED_PRODUCTS],
    SEED_CATEGORIES,
    { search: 'SECRET', pageSize: 24 }
  );
  assert.equal(res.totalItems, 0);
  assert.equal(res.items.length, 0);
});

test('queryShopCatalog supports category ancestry filtering, sorting, and search', () => {
  const asc = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, {
    sort: 'price_asc',
    page: 1,
    pageSize: 8,
  });
  const desc = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, {
    sort: 'price_desc',
    page: 1,
    pageSize: 8,
  });
  assert.equal(asc.items.length, 8);
  assert.equal(desc.items.length, 8);
  assert.notEqual(asc.items[0].id, desc.items[0].id);

  const firstCat = SEED_CATEGORIES.find((c) => c.visible && !c.isDefault);
  assert.ok(firstCat);
  const byCat = queryShopCatalog(SEED_PRODUCTS, SEED_CATEGORIES, {
    category: firstCat.slug,
    pageSize: 12,
  });
  assert.equal(byCat.activeCategory?.id, firstCat.id);
  assert.ok(byCat.breadcrumbs.length >= 3);
});

test('normalizeShopCatalogQuery, parseShopSearchParams, and buildShopQueryString sanitize inputs', () => {
  const normalized = normalizeShopCatalogQuery({
    page: -5,
    pageSize: 9999,
    sort: 'invalid_sort' as 'featured',
    search: '  lantern  ',
  });
  assert.equal(normalized.page, 1);
  assert.equal(normalized.pageSize, MAX_SHOP_PAGE_SIZE);
  assert.equal(normalized.sort, 'featured');
  assert.equal(normalized.search, 'lantern');

  const parsed = parseShopSearchParams(
    new URLSearchParams('page=3&pageSize=8&category=lighting&inStock=1&sort=price_desc&q=brass')
  );
  assert.equal(parsed.page, 3);
  assert.equal(parsed.pageSize, 8);
  assert.equal(parsed.category, 'lighting');
  assert.equal(parsed.inStockOnly, true);
  assert.equal(parsed.sort, 'price_desc');
  assert.equal(parsed.search, 'brass');

  // Default values are omitted from canonical query string
  assert.equal(
    buildShopQueryString({
      page: 1,
      pageSize: DEFAULT_SHOP_PAGE_SIZE,
      category: 'all',
      sort: 'featured',
    }),
    ''
  );
  assert.equal(
    buildShopQueryString({
      page: 2,
      pageSize: 8,
      category: 'lighting',
      inStockOnly: true,
    }),
    'category=lighting&inStock=1&pageSize=8&page=2'
  );
});
