import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountPercent,
  createCategoryShowcaseBlock,
  getCarouselCategories,
  getCategorySectionProducts,
  getCountdownParts,
  getFlashSaleProducts,
  reorderHomepageBlocks,
  resolveCategoryFeaturedImage,
} from './homepage-sections';
import { DEFAULT_CATEGORY } from './product-media';
import type { Category, HomepageBlock, Product } from './types';

const sampleCategories: Category[] = [
  DEFAULT_CATEGORY,
  {
    id: 'cat-ecoblueher',
    parentId: null,
    name: 'Ecoblueher',
    slug: 'ecoblueher',
    description: 'Flagship pieces',
    sortOrder: 1,
    visible: true,
  },
  {
    id: 'cat-perfume',
    parentId: null,
    name: 'Perfume',
    slug: 'perfume',
    description: 'Fine fragrances',
    sortOrder: 2,
    visible: true,
  },
  {
    id: 'cat-perfume-oud',
    parentId: 'cat-perfume',
    name: 'Oud Collection',
    slug: 'oud-collection',
    description: 'Sub-category',
    sortOrder: 3,
    visible: true,
  },
  {
    id: 'cat-hidden',
    parentId: null,
    name: 'Hidden Cat',
    slug: 'hidden-cat',
    description: 'Not visible',
    sortOrder: 4,
    visible: false,
  },
];

const baseProduct: Product = {
  id: 'p1',
  title: 'Test Item',
  slug: 'test-item',
  shortDescription: 'Desc',
  longDescription: 'Long',
  sku: 'SKU-1',
  regularPrice: 1000,
  salePrice: null,
  stockQty: 10,
  lowStockThreshold: 2,
  featuredImage: '/images/product_brass_lantern_1796159224595.jpg',
  galleryImages: [],
  categoryIds: ['cat-ecoblueher'],
  tags: [],
  weightKg: 1,
  dimensions: '10x10',
  status: 'published',
  createdAt: '2026-10-01T00:00:00Z',
};

const sampleProducts: Product[] = [
  { ...baseProduct, id: 'p1', regularPrice: 1000, salePrice: 800, categoryIds: ['cat-ecoblueher'] },
  { ...baseProduct, id: 'p2', regularPrice: 500, salePrice: 300, categoryIds: ['cat-perfume-oud'] },
  { ...baseProduct, id: 'p3', regularPrice: 400, salePrice: null, categoryIds: ['cat-perfume'] },
  {
    ...baseProduct,
    id: 'p4',
    regularPrice: 600,
    salePrice: 300,
    categoryIds: ['cat-ecoblueher'],
    status: 'draft',
  },
];

test('calculateDiscountPercent rounds discount and handles non-discounted items', () => {
  assert.equal(calculateDiscountPercent(1000, 800), 20);
  assert.equal(calculateDiscountPercent(1450, 1290), 11);
  assert.equal(calculateDiscountPercent(500, null), 0);
  assert.equal(calculateDiscountPercent(500, 500), 0);
  assert.equal(calculateDiscountPercent(500, 600), 0);
});

test('getCountdownParts returns accurate remaining time and handles expired dates', () => {
  const now = Date.parse('2026-12-03T10:00:00Z');
  const future = '2026-12-04T12:30:45Z';
  assert.deepEqual(getCountdownParts(future, now), {
    expired: false,
    days: 1,
    hours: 2,
    minutes: 30,
    seconds: 45,
  });
  assert.deepEqual(getCountdownParts('2026-12-03T09:59:59Z', now), {
    expired: true,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });
});

test('getCarouselCategories excludes default and hidden categories and counts sub-category products', () => {
  const autoItems = getCarouselCategories(sampleCategories, sampleProducts, { itemCount: 10 });
  assert.deepEqual(
    autoItems.map((i) => i.category.id),
    ['cat-ecoblueher', 'cat-perfume']
  );
  // p2 is in child cat-perfume-oud and p3 is in cat-perfume => 2 published products
  assert.equal(autoItems[1].productCount, 2);
  // p4 is draft, so only p1 counts for cat-ecoblueher
  assert.equal(autoItems[0].productCount, 1);

  const curated = getCarouselCategories(sampleCategories, sampleProducts, {
    categoryIds: ['cat-perfume'],
    itemCount: 10,
  });
  assert.deepEqual(
    curated.map((i) => i.category.id),
    ['cat-perfume']
  );
});

test('getFlashSaleProducts sorts auto flash sales by highest discount and respects curated list', () => {
  const autoSales = getFlashSaleProducts(sampleProducts, { itemCount: 4 });
  assert.deepEqual(
    autoSales.map((p) => p.id),
    ['p2', 'p1'] // 40% before 20%; draft p4 excluded
  );

  const curatedSales = getFlashSaleProducts(sampleProducts, {
    flashProductIds: ['p3', 'p1'],
    itemCount: 2,
  });
  assert.deepEqual(
    curatedSales.map((p) => p.id),
    ['p3', 'p1']
  );
});

test('getCategorySectionProducts matches parent and child categories and excludes drafts', () => {
  const res = getCategorySectionProducts(sampleProducts, sampleCategories, {
    categoryId: 'cat-perfume',
    itemCount: 4,
  });
  assert.equal(res.category?.id, 'cat-perfume');
  assert.deepEqual(
    res.products.map((p) => p.id),
    ['p2', 'p3']
  );
});

test('reorderHomepageBlocks and createCategoryShowcaseBlock maintain sequential ordering', () => {
  const blocks: HomepageBlock[] = [
    {
      id: 'b1',
      type: 'hero_slider',
      title: 'Hero',
      subtitle: '',
      active: true,
      order: 1,
      itemCount: 2,
    },
    {
      id: 'b2',
      type: 'flash_sales',
      title: 'Flash',
      subtitle: '',
      active: true,
      order: 2,
      itemCount: 4,
    },
  ];
  const moved = reorderHomepageBlocks(blocks, 1, -1);
  assert.deepEqual(
    moved.map((b) => [b.id, b.order]),
    [
      ['b2', 1],
      ['b1', 2],
    ]
  );

  const added = createCategoryShowcaseBlock(moved, sampleCategories[2], 'test');
  assert.equal(added.type, 'category_showcase');
  assert.equal(added.categoryId, 'cat-perfume');
  assert.equal(added.order, 3);
});

test('resolveCategoryFeaturedImage and getCarouselCategories prioritize category featuredImage over product fallback', () => {
  const customImage = '/images/product_atlas_rug_1796159225924.jpg';
  const categoriesWithImage: Category[] = [
    ...sampleCategories.map((c) =>
      c.id === 'cat-ecoblueher' ? { ...c, featuredImage: customImage } : c
    ),
    {
      id: 'cat-empty-with-img',
      parentId: null,
      name: 'Empty With Image',
      slug: 'empty-with-image',
      description: 'Has custom featured image but 0 products',
      featuredImage: '/images/product_zellige_vase_1796159225605.jpg',
      sortOrder: 5,
      visible: true,
    },
  ];

  // Custom image wins even when category has products with different images
  assert.equal(
    resolveCategoryFeaturedImage({ featuredImage: customImage }, sampleProducts),
    customImage
  );
  // Whitespace-only image falls back to product image
  assert.equal(
    resolveCategoryFeaturedImage({ featuredImage: '   ' }, sampleProducts),
    baseProduct.featuredImage
  );
  // No custom image and no products returns null
  assert.equal(resolveCategoryFeaturedImage({ featuredImage: undefined }, []), null);

  const carousel = getCarouselCategories(categoriesWithImage, sampleProducts, { itemCount: 10 });
  const ecoblueherCard = carousel.find((c) => c.category.id === 'cat-ecoblueher');
  const perfumeCard = carousel.find((c) => c.category.id === 'cat-perfume');
  const emptyWithImgCard = carousel.find((c) => c.category.id === 'cat-empty-with-img');

  assert.equal(ecoblueherCard?.previewImage, customImage);
  assert.equal(perfumeCard?.previewImage, baseProduct.featuredImage);
  assert.equal(emptyWithImgCard?.productCount, 0);
  assert.equal(
    emptyWithImgCard?.previewImage,
    '/images/product_zellige_vase_1796159225605.jpg'
  );
});
