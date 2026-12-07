import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CATEGORY_ID,
  deleteCategoryWithFallback,
  ensureDefaultCategory,
  ensureProductCategories,
  MAX_GALLERY_PHOTOS,
  searchAndPaginateCategories,
  validateGallerySelection,
  validateImageFile,
} from './product-media.ts';
import type { Category, Product } from './types.ts';

test('validateImageFile enforces dynamic MB upload size limit and image MIME type', () => {
  const oneMb = 1024 * 1024;

  // Under 1 MB image passes
  assert.deepEqual(
    validateImageFile({ name: 'lamp.jpg', type: 'image/jpeg', size: 600 * 1024 }, 1),
    { ok: true }
  );

  // Over 1 MB image fails when setting is 1 MB
  const over1Mb = validateImageFile(
    { name: 'huge.png', type: 'image/png', size: Math.round(1.4 * oneMb) },
    1
  );
  assert.equal(over1Mb.ok, false);

  // Same 1.4 MB image passes when dynamic setting is increased to 2 MB
  assert.deepEqual(
    validateImageFile({ name: 'huge.png', type: 'image/png', size: Math.round(1.4 * oneMb) }, 2),
    { ok: true }
  );

  // Non-image file fails
  const pdfCheck = validateImageFile({ name: 'spec.pdf', type: 'application/pdf', size: 50000 }, 2);
  assert.equal(pdfCheck.ok, false);
});

test('validateGallerySelection enforces 3-photo gallery limit and skips oversized files', () => {
  const files = [
    { name: 'a.jpg', type: 'image/jpeg', size: 200 * 1024 },
    { name: 'too-big.png', type: 'image/png', size: 2 * 1024 * 1024 },
    { name: 'b.webp', type: 'image/webp', size: 300 * 1024 },
    { name: 'c.jpg', type: 'image/jpeg', size: 150 * 1024 },
    { name: 'd.jpg', type: 'image/jpeg', size: 150 * 1024 },
  ];

  const res = validateGallerySelection({
    existingCount: 0,
    incomingFiles: files,
    maxSizeMb: 1,
    maxGallery: MAX_GALLERY_PHOTOS,
  });

  assert.deepEqual(
    res.accepted.map((f) => f.name),
    ['a.jpg', 'b.webp', 'c.jpg']
  );
  assert.equal(res.errors.length, 2); // too-big.png + d.jpg overflow

  const fullRes = validateGallerySelection({
    existingCount: 3,
    incomingFiles: [{ name: 'extra.jpg', type: 'image/jpeg', size: 100 * 1024 }],
    maxSizeMb: 1,
  });
  assert.equal(fullRes.accepted.length, 0);
  assert.equal(fullRes.errors.length, 1);
});

test('searchAndPaginateCategories filters hierarchically and paginates dynamically', () => {
  const categories: Category[] = Array.from({ length: 15 }, (_, idx) => ({
    id: `cat-${idx + 1}`,
    parentId: idx === 1 ? 'cat-1' : null,
    name: idx === 0 ? 'Botanical Apothecary' : idx === 1 ? 'Organic Serums' : `Category ${idx + 1}`,
    slug: idx === 0 ? 'botanical-apothecary' : idx === 1 ? 'organic-serums' : `category-${idx + 1}`,
    description: '',
    sortOrder: idx + 1,
    visible: true,
  }));

  const page1 = searchAndPaginateCategories(categories, '', 10);
  assert.equal(page1.items.length, 10);
  assert.equal(page1.totalMatches, 15);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.items[1].displayLabel, 'Botanical Apothecary › Organic Serums');

  const searched = searchAndPaginateCategories(categories, 'serums', 10);
  assert.equal(searched.items.length, 1);
  assert.equal(searched.items[0].id, 'cat-2');
  assert.equal(searched.hasMore, false);
});

test('deleteCategoryWithFallback protects Default category and auto-assigns uncategorized products to Default', () => {
  const categories = ensureDefaultCategory([
    {
      id: 'cat-ceramics',
      parentId: null,
      name: 'Ceramics & Objects',
      slug: 'ceramics-and-objects',
      description: '',
      sortOrder: 1,
      visible: true,
    },
    {
      id: 'cat-bowls',
      parentId: 'cat-ceramics',
      name: 'Bowls',
      slug: 'bowls',
      description: '',
      sortOrder: 2,
      visible: true,
    },
    {
      id: 'cat-textiles',
      parentId: null,
      name: 'Handwoven Textiles',
      slug: 'handwoven-textiles',
      description: '',
      sortOrder: 3,
      visible: true,
    },
  ]);

  const baseProd: Product = {
    id: 'p1',
    title: 'Ceramic Vessel',
    slug: 'ceramic-vessel',
    shortDescription: '',
    longDescription: '',
    sku: 'SKU-1',
    regularPrice: 500,
    salePrice: null,
    stockQty: 5,
    lowStockThreshold: 2,
    featuredImage: '/images/test.jpg',
    galleryImages: [],
    categoryIds: ['cat-ceramics'],
    tags: [],
    weightKg: 1,
    dimensions: '10x10',
    status: 'published',
    createdAt: '2026-12-01T00:00:00Z',
  };

  const products: Product[] = [
    baseProd,
    { ...baseProd, id: 'p2', title: 'Dual Cat Item', categoryIds: ['cat-ceramics', 'cat-textiles'] },
    { ...baseProd, id: 'p3', title: 'Uncategorized Legacy', categoryIds: [] },
    { ...baseProd, id: 'p4', title: 'Textiles Only Item', categoryIds: ['cat-textiles'] },
  ];

  // Hydrating legacy uncategorized products assigns Default automatically
  const normalizedProducts = ensureProductCategories(products, categories);
  assert.deepEqual(normalizedProducts[2].categoryIds, [DEFAULT_CATEGORY_ID]);

  // Attempting to delete Default category is blocked
  const blocked = deleteCategoryWithFallback(categories, normalizedProducts, DEFAULT_CATEGORY_ID);
  assert.equal(blocked.deleted, false);
  assert.equal(blocked.categories.length, categories.length);

  // Deleting Ceramics moves ALL products in Ceramics (p1 and p2) straight to Default, keeps p4 untouched, promotes Bowls to top-level
  const result = deleteCategoryWithFallback(categories, normalizedProducts, 'cat-ceramics');
  assert.equal(result.deleted, true);
  assert.equal(result.reassignedCount, 2);
  assert.equal(result.categories.find((c) => c.id === 'cat-bowls')?.parentId, null);
  assert.deepEqual(result.products.find((p) => p.id === 'p1')?.categoryIds, [DEFAULT_CATEGORY_ID]);
  assert.deepEqual(result.products.find((p) => p.id === 'p2')?.categoryIds, [DEFAULT_CATEGORY_ID]);
  assert.deepEqual(result.products.find((p) => p.id === 'p4')?.categoryIds, ['cat-textiles']);
});
