'use client';

import React, { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronRight, Search } from 'lucide-react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { ProductCard } from '@/components/ProductCard';
import { SafeImage } from '@/components/SafeImage';
import { BreadcrumbTrail } from '@/components/storefront/BreadcrumbTrail';
import {
  buildShopPageBreadcrumbs,
  getCategoryDescendantIds,
  getDirectSubcategories,
  getOrderedCategoryTree,
} from '@/lib/category-breadcrumbs';
import { resolveCategorySeoMetadata } from '@/lib/category-seo';
import { getEffectiveProductPrice } from '@/lib/commission-engine';
import {
  extractCatalogAttributeFacets,
  getProductTotalStock,
  productMatchesAttributeFilter,
} from '@/lib/product-variants';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '@/lib/seed';
import { useApp } from '@/lib/store';

const emptySubscribe = () => () => {};

function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get('category') ?? 'all';
  const { state, hydrated } = useApp();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const ready = isClient && hydrated;

  const selectedCategory = ready ? categoryParam : 'all';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  const displayCategories = ready ? state.categories : SEED_CATEGORIES;
  const displayProducts = ready ? state.products : SEED_PRODUCTS;

  const publishedProducts = useMemo(
    () => displayProducts.filter((p) => p.status === 'published'),
    [displayProducts]
  );

  const attributeFacets = useMemo(
    () => extractCatalogAttributeFacets(publishedProducts),
    [publishedProducts]
  );

  const orderedCategoryOptions = useMemo(
    () => getOrderedCategoryTree(displayCategories, true),
    [displayCategories]
  );

  const activeCategory = useMemo(
    () =>
      selectedCategory === 'all'
        ? null
        : displayCategories.find(
            (c) => c.slug === selectedCategory || c.id === selectedCategory
          ) ?? null,
    [displayCategories, selectedCategory]
  );

  const breadcrumbs = useMemo(
    () => buildShopPageBreadcrumbs(displayCategories, ready ? activeCategory : null),
    [displayCategories, ready, activeCategory]
  );

  const childSubcategories = useMemo(
    () =>
      ready && activeCategory ? getDirectSubcategories(displayCategories, activeCategory.id) : [],
    [ready, activeCategory, displayCategories]
  );

  const storeName = state.settings.storeName || 'ecoblueher';
  const activeSeo = useMemo(
    () => (ready && activeCategory ? resolveCategorySeoMetadata(activeCategory, storeName) : null),
    [ready, activeCategory, storeName]
  );
  const activeSeoTitle = activeSeo?.title ?? null;
  const activeSeoDescription = activeSeo?.description ?? null;

  useEffect(() => {
    const previousTitle = document.title;
    const metaDescEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDesc = metaDescEl?.getAttribute('content') ?? null;

    if (activeSeoTitle) {
      document.title = activeSeoTitle;
    }
    if (activeSeoDescription && metaDescEl) {
      metaDescEl.setAttribute('content', activeSeoDescription);
    }

    return () => {
      document.title = previousTitle;
      if (metaDescEl && previousDesc !== null) {
        metaDescEl.setAttribute('content', previousDesc);
      }
    };
  }, [activeSeoTitle, activeSeoDescription]);

  const selectCategory = (slugOrAll: string) => {
    const nextUrl =
      slugOrAll === 'all' ? '/shop' : `/shop?category=${encodeURIComponent(slugOrAll)}`;
    router.replace(nextUrl, { scroll: false });
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedColor !== 'all' ||
    selectedSize !== 'all' ||
    Boolean(searchQuery.trim()) ||
    inStockOnly;

  const resetAllFilters = () => {
    selectCategory('all');
    setSelectedColor('all');
    setSelectedSize('all');
    setSearchQuery('');
    setInStockOnly(false);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedCat = activeCategory;

    // Include all nested descendant category IDs when a parent category is selected
    const validCatIds = matchedCat
      ? getCategoryDescendantIds(displayCategories, matchedCat.id)
      : [];

    let list = publishedProducts.filter((p) => {
      if (inStockOnly && getProductTotalStock(p) <= 0) return false;
      if (matchedCat && !p.categoryIds.some((id) => validCatIds.includes(id))) return false;
      if (
        !productMatchesAttributeFilter(p, {
          color: selectedColor !== 'all' ? selectedColor : undefined,
          size: selectedSize !== 'all' ? selectedSize : undefined,
        })
      ) {
        return false;
      }
      if (q) {
        const variationTokens = (p.variations ?? [])
          .filter((v) => v.enabled)
          .map((v) => `${v.sku} ${Object.values(v.attributes).join(' ')}`)
          .join(' ');
        const hay = `${p.title} ${p.shortDescription} ${p.sku} ${p.tags.join(' ')} ${variationTokens}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      list = [...list].sort((a, b) => getEffectiveProductPrice(a) - getEffectiveProductPrice(b));
    } else if (sortBy === 'price_desc') {
      list = [...list].sort((a, b) => getEffectiveProductPrice(b) - getEffectiveProductPrice(a));
    }

    return list;
  }, [
    publishedProducts,
    displayCategories,
    activeCategory,
    searchQuery,
    selectedColor,
    selectedSize,
    sortBy,
    inStockOnly,
  ]);

  const activeColorFacet = useMemo(
    () =>
      selectedColor === 'all'
        ? null
        : attributeFacets.colors.find((c) => c.value === selectedColor) ?? null,
    [attributeFacets.colors, selectedColor]
  );

  return (
    <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-10">
      <BreadcrumbTrail items={breadcrumbs} className="mb-6" />

      <div className="pb-8 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          {ready && activeCategory?.featuredImage?.trim() && (
            <div className="w-20 h-14 sm:w-24 sm:h-16 rounded-md overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
              <SafeImage
                src={activeCategory.featuredImage.trim()}
                alt={activeCategory.name}
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-slate-900 tracking-tight truncate">
              {ready && activeCategory ? activeCategory.name : 'Collection'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-xl">
              {(ready && activeCategory?.description) ||
                'Handcrafted architectural lighting, mineral ceramics, textiles, and Souss botanicals.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search objects, color, size, SKU..."
              aria-label="Search products"
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md w-full sm:w-64 text-slate-900"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-md text-slate-800 w-full sm:w-auto"
          >
            <option value="featured">Featured order</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Category, Color & Size Filter Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
          <select
            value={selectedCategory}
            onChange={(e) => selectCategory(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer max-w-full sm:w-60"
          >
            <option value="all">All Categories ({orderedCategoryOptions.length})</option>
            {orderedCategoryOptions.map(({ category, pathLabel }) => (
              <option key={category.id} value={category.slug}>
                {pathLabel}
              </option>
            ))}
          </select>

          {attributeFacets.colors.length > 0 && (
            <div className="inline-flex items-center gap-1.5">
              {activeColorFacet && (
                <span
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                  style={{ backgroundColor: activeColorFacet.hex }}
                />
              )}
              <select
                value={selectedColor}
                onChange={(e) => setSelectedColor(e.target.value)}
                aria-label="Filter by color"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer"
              >
                <option value="all">All Colors ({attributeFacets.colors.length})</option>
                {attributeFacets.colors.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.value}
                  </option>
                ))}
              </select>
            </div>
          )}

          {attributeFacets.sizes.length > 0 && (
            <select
              value={selectedSize}
              onChange={(e) => setSelectedSize(e.target.value)}
              aria-label="Filter by size"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer"
            >
              <option value="all">All Sizes ({attributeFacets.sizes.length})</option>
              {attributeFacets.sizes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="rounded border-slate-300 text-teal-800"
          />
          In stock only
        </label>
      </div>

      {/* Direct Sub-Categories Strip when browsing a parent category */}
      {childSubcategories.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="text-slate-500 font-medium">Sub-categories:</span>
          {childSubcategories.map((sub) => (
            <Link
              key={sub.id}
              href={`/shop?category=${encodeURIComponent(sub.slug)}`}
              className="inline-flex items-center gap-1 font-medium text-teal-800 hover:text-teal-950 transition-colors"
            >
              <span>{sub.name}</span>
              <ChevronRight aria-hidden="true" className="w-3 h-3 text-teal-700/70" />
            </Link>
          ))}
        </div>
      )}

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="mt-16 text-center py-16 border border-slate-200 rounded-lg bg-white">
          <p className="text-base font-medium text-slate-900">No objects match your filters</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search term or selecting a different category, color, or size.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-teal-800 rounded-md cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-7">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ShopPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-16 text-sm text-slate-500">
            Loading catalog...
          </div>
        }
      >
        <ShopContent />
      </Suspense>
    </StorefrontShell>
  );
}
