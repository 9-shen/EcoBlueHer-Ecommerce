import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterAndPaginateOptions,
  queryAffiliateTargetOptions,
  type ComboboxOption,
} from './searchable-combobox.ts';

const SAMPLE_OPTIONS: ComboboxOption[] = Array.from({ length: 25 }, (_, idx) => ({
  value: `u-${idx + 1}`,
  label: `Member ${idx + 1}`,
  subtitle: `member${idx + 1}@daratlas.ma`,
  meta: `REF-M${idx + 1}`,
  keywords: idx === 18 ? ['vip', 'marrakech'] : undefined,
}));

test('filterAndPaginateOptions bounds initial slice to avoid rendering full list', () => {
  const page1 = filterAndPaginateOptions(SAMPLE_OPTIONS, '', 8);
  assert.equal(page1.items.length, 8);
  assert.equal(page1.totalMatches, 25);
  assert.equal(page1.hasMore, true);
  assert.equal(page1.remainingCount, 17);

  const page2 = filterAndPaginateOptions(SAMPLE_OPTIONS, '', 16);
  assert.equal(page2.items.length, 16);
  assert.equal(page2.hasMore, true);
  assert.equal(page2.remainingCount, 9);

  const all = filterAndPaginateOptions(SAMPLE_OPTIONS, '', 30);
  assert.equal(all.items.length, 25);
  assert.equal(all.hasMore, false);
  assert.equal(all.remainingCount, 0);
});

test('filterAndPaginateOptions matches multi-word queries across label, subtitle, meta, and keywords', () => {
  const byCode = filterAndPaginateOptions(SAMPLE_OPTIONS, 'REF-M19', 8);
  assert.equal(byCode.totalMatches, 1);
  assert.equal(byCode.items[0].value, 'u-19');

  const byMultiToken = filterAndPaginateOptions(SAMPLE_OPTIONS, 'marrakech member 19', 8);
  assert.equal(byMultiToken.totalMatches, 1);
  assert.equal(byMultiToken.items[0].value, 'u-19');

  const noMatch = filterAndPaginateOptions(SAMPLE_OPTIONS, 'nonexistent-xyz', 8);
  assert.equal(noMatch.totalMatches, 0);
  assert.equal(noMatch.items.length, 0);
  assert.equal(noMatch.hasMore, false);
});

test('filterAndPaginateOptions keeps pinned options at the top of matching results', () => {
  const withPinned: ComboboxOption[] = [
    ...SAMPLE_OPTIONS.slice(0, 5),
    {
      value: 'generic',
      label: 'Any Downline Member',
      subtitle: 'Preview all active tiers',
      pinned: true,
    },
  ];

  const result = filterAndPaginateOptions(withPinned, '', 4);
  assert.equal(result.items[0].value, 'generic');
  assert.equal(result.items.length, 4);
  assert.equal(result.hasMore, true);
});

test('queryAffiliateTargetOptions filters published products, supports SKU/title search, and bounds page size', () => {
  const categories = [
    { id: 'cat-1', name: 'Lighting', slug: 'lighting', parentId: null },
    { id: 'cat-2', name: 'Brass Lamps', slug: 'brass-lamps', parentId: 'cat-1' },
  ];
  const products = [
    {
      id: 'p-1',
      title: 'Fez Pierced Brass Table Lamp',
      slug: 'fez-lamp',
      sku: 'DA-LGT-001',
      status: 'published',
      regularPrice: 1290,
      salePrice: null,
      categoryIds: ['cat-2'],
    },
    {
      id: 'p-2',
      title: 'Draft Unpublished Vase',
      slug: 'draft-vase',
      sku: 'DA-DRF-999',
      status: 'draft',
      regularPrice: 400,
      salePrice: null,
      categoryIds: ['cat-1'],
    },
    {
      id: 'p-3',
      title: 'Atlas Cedar Candle',
      slug: 'atlas-candle',
      sku: 'DA-APO-019',
      status: 'published',
      regularPrice: 420,
      salePrice: 360,
      categoryIds: ['cat-1'],
    },
  ];

  // Excludes draft products
  const allProd = queryAffiliateTargetOptions({
    targetType: 'product',
    products,
    categories,
    limit: 1,
  });
  assert.equal(allProd.totalMatches, 2);
  assert.equal(allProd.items.length, 1);
  assert.equal(allProd.hasMore, true);

  // Searches by SKU and reflects salePrice
  const bySku = queryAffiliateTargetOptions({
    targetType: 'product',
    products,
    categories,
    query: 'DA-APO-019',
    limit: 6,
  });
  assert.equal(bySku.totalMatches, 1);
  assert.equal(bySku.items[0].value, 'p-3');
  assert.equal(bySku.items[0].meta, '360.00 MAD');

  // Category mode formats parent/child path and counts published items
  const catSearch = queryAffiliateTargetOptions({
    targetType: 'category',
    products,
    categories,
    query: 'brass',
    limit: 6,
  });
  assert.equal(catSearch.totalMatches, 1);
  assert.equal(catSearch.items[0].label, 'Lighting / Brass Lamps');
  assert.equal(catSearch.items[0].meta, '1 item');
});

