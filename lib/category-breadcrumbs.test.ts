import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCategoriesPageBreadcrumbs,
  buildProductPageBreadcrumbs,
  buildShopPageBreadcrumbs,
  formatCategoryPathLabel,
  getCategoryAncestryChain,
  getCategoryDescendantIds,
  getOrderedCategoryTree,
  getPrimaryProductCategory,
} from './category-breadcrumbs';
import { DEFAULT_CATEGORY } from './product-media';
import type { Category } from './types';

const hierarchyCategories: Category[] = [
  DEFAULT_CATEGORY,
  {
    id: 'cat-perfume',
    parentId: null,
    name: 'Perfume',
    slug: 'perfume',
    description: 'Fine fragrances',
    sortOrder: 1,
    visible: true,
  },
  {
    id: 'cat-oud',
    parentId: 'cat-perfume',
    name: 'Oud & Amber',
    slug: 'oud-and-amber',
    description: 'Resinous oud scents',
    sortOrder: 2,
    visible: true,
  },
  {
    id: 'cat-attar',
    parentId: 'cat-oud',
    name: 'Pure Attar',
    slug: 'pure-attar',
    description: 'Concentrated oil perfumes',
    sortOrder: 3,
    visible: true,
  },
  {
    id: 'cat-kitchen',
    parentId: null,
    name: 'Kitchen',
    slug: 'kitchen',
    description: 'Tableware and vessels',
    sortOrder: 4,
    visible: true,
  },
];

test('getCategoryAncestryChain resolves multi-level hierarchies and resists cycles', () => {
  const chain = getCategoryAncestryChain(hierarchyCategories, 'pure-attar');
  assert.deepEqual(
    chain.map((c) => c.id),
    ['cat-perfume', 'cat-oud', 'cat-attar']
  );

  assert.equal(
    formatCategoryPathLabel(hierarchyCategories, hierarchyCategories[3]),
    'Perfume › Oud & Amber › Pure Attar'
  );

  const cyclic: Category[] = [
    { ...hierarchyCategories[1], parentId: 'cat-oud' },
    { ...hierarchyCategories[2], parentId: 'cat-perfume' },
  ];
  const safeChain = getCategoryAncestryChain(cyclic, 'cat-oud');
  assert.equal(safeChain.length, 2);
});

test('getCategoryDescendantIds collects nested descendants recursively', () => {
  assert.deepEqual(getCategoryDescendantIds(hierarchyCategories, 'cat-perfume'), [
    'cat-perfume',
    'cat-oud',
    'cat-attar',
  ]);
  assert.deepEqual(getCategoryDescendantIds(hierarchyCategories, 'cat-attar'), ['cat-attar']);
});

test('buildCategoriesPageBreadcrumbs and buildShopPageBreadcrumbs build clickable ancestor paths', () => {
  assert.deepEqual(buildCategoriesPageBreadcrumbs(hierarchyCategories, null), [
    { label: 'Home', href: '/' },
    { label: 'Categories' },
  ]);

  assert.deepEqual(buildCategoriesPageBreadcrumbs(hierarchyCategories, hierarchyCategories[3]), [
    { label: 'Home', href: '/' },
    { label: 'Categories', href: '/categories' },
    { label: 'Perfume', href: '/categories?category=perfume' },
    { label: 'Oud & Amber', href: '/categories?category=oud-and-amber' },
    { label: 'Pure Attar' },
  ]);

  assert.deepEqual(buildShopPageBreadcrumbs(hierarchyCategories, null), [
    { label: 'Home', href: '/' },
    { label: 'Shop' },
  ]);

  assert.deepEqual(buildShopPageBreadcrumbs(hierarchyCategories, hierarchyCategories[3]), [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Perfume', href: '/shop?category=perfume' },
    { label: 'Oud & Amber', href: '/shop?category=oud-and-amber' },
    { label: 'Pure Attar' },
  ]);
});

test('buildProductPageBreadcrumbs picks deepest sub-category and builds full trail', () => {
  const primary = getPrimaryProductCategory(hierarchyCategories, {
    categoryIds: ['cat-perfume', 'cat-attar'],
  });
  assert.equal(primary?.id, 'cat-attar');

  const crumbs = buildProductPageBreadcrumbs(hierarchyCategories, {
    title: 'Royal Atlas Attar',
    categoryIds: ['cat-perfume', 'cat-attar'],
  });
  assert.deepEqual(crumbs, [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Perfume', href: '/shop?category=perfume' },
    { label: 'Oud & Amber', href: '/shop?category=oud-and-amber' },
    { label: 'Pure Attar', href: '/shop?category=pure-attar' },
    { label: 'Royal Atlas Attar' },
  ]);
});

test('getOrderedCategoryTree groups sub-categories beneath their parent with path labels', () => {
  const tree = getOrderedCategoryTree(hierarchyCategories, false);
  assert.deepEqual(
    tree.map((n) => [n.category.id, n.depth, n.pathLabel]),
    [
      ['cat-perfume', 0, 'Perfume'],
      ['cat-oud', 1, 'Perfume › Oud & Amber'],
      ['cat-attar', 2, 'Perfume › Oud & Amber › Pure Attar'],
      ['cat-kitchen', 0, 'Kitchen'],
    ]
  );
});
