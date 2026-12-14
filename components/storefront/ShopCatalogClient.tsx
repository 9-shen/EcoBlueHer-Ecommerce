'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { ProductCard } from '@/components/ProductCard';
import { SafeImage } from '@/components/SafeImage';
import { BreadcrumbTrail } from '@/components/storefront/BreadcrumbTrail';
import { resolveCategorySeoMetadata } from '@/lib/category-seo';
import {
  buildShopQueryString,
  parseShopSearchParams,
  SHOP_PAGE_SIZE_OPTIONS,
  type NormalizedShopCatalogQuery,
  type ShopCatalogPageResult,
  type ShopCatalogSort,
} from '@/lib/shop-catalog-query';
import { useApp } from '@/lib/store';
import { getGridColsClass, resolveSectionDesign } from '@/lib/storefront-theme';

interface ShopCatalogClientProps {
  initialParams: NormalizedShopCatalogQuery;
  initialResult: ShopCatalogPageResult;
}

function getVisiblePageNumbers(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push('ellipsis');
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push('ellipsis');
  pages.push(totalPages);
  return pages;
}

export function ShopCatalogClient({
  initialParams,
  initialResult,
}: ShopCatalogClientProps) {
  const searchParams = useSearchParams();
  const { state, hydrated } = useApp();
  const catalogTopRef = useRef<HTMLDivElement>(null);

  const [page, setPage] = useState<number>(initialParams.page);
  const [pageSize, setPageSize] = useState<number>(initialParams.pageSize);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialParams.category);
  const [selectedColor, setSelectedColor] = useState<string>(initialParams.color);
  const [selectedSize, setSelectedSize] = useState<string>(initialParams.size);
  const [searchQuery, setSearchQuery] = useState<string>(initialParams.search);
  const [sortBy, setSortBy] = useState<ShopCatalogSort>(initialParams.sort);
  const [inStockOnly, setInStockOnly] = useState<boolean>(initialParams.inStockOnly);

  const [result, setResult] = useState<ShopCatalogPageResult>(initialResult);
  const [loading, setLoading] = useState<boolean>(false);

  // Sync external Link navigation to /shop?category=... into filter state
  const urlSearchString = searchParams.toString();
  const prevUrlSearchRef = useRef<string>(urlSearchString);
  useEffect(() => {
    if (urlSearchString === prevUrlSearchRef.current) return;
    prevUrlSearchRef.current = urlSearchString;
    const parsed = parseShopSearchParams(new URLSearchParams(urlSearchString));
    setPage(parsed.page);
    setPageSize(parsed.pageSize);
    setSelectedCategory(parsed.category);
    setSelectedColor(parsed.color);
    setSelectedSize(parsed.size);
    setSearchQuery(parsed.search);
    setSortBy(parsed.sort);
    setInStockOnly(parsed.inStockOnly);
  }, [urlSearchString]);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const catalogFingerprint = useMemo(() => {
    const productDigest = state.products
      .map((p) => `${p.id}:${p.status}:${p.regularPrice}:${p.salePrice ?? ''}:${p.stockQty}`)
      .join('|');
    const categoryDigest = state.categories
      .map((c) => `${c.id}:${c.slug}:${c.visible ? 1 : 0}`)
      .join('|');
    return `${hydrated ? 1 : 0}:${state.products.length}:${state.categories.length}:${productDigest}:${categoryDigest}`;
  }, [hydrated, state.products, state.categories]);

  // Keep browser URL synchronized with current server-side query & page
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = buildShopQueryString({
      page,
      pageSize,
      category: selectedCategory,
      color: selectedColor,
      size: selectedSize,
      search: searchQuery,
      sort: sortBy,
      inStockOnly,
    });
    const nextUrl = qs ? `/shop?${qs}` : '/shop';
    if (window.location.pathname + window.location.search !== nextUrl) {
      prevUrlSearchRef.current = qs;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    page,
    pageSize,
    selectedCategory,
    selectedColor,
    selectedSize,
    searchQuery,
    sortBy,
    inStockOnly,
  ]);

  // Query server API route (/api/shop/products) for server-side filtering, sorting & pagination
  const hasMountedRef = useRef(false);
  useEffect(() => {
    if (!hydrated) return;

    const controller = new AbortController();
    let active = true;

    async function fetchServerCatalogPage() {
      setLoading(true);
      try {
        const res = await fetch('/api/shop/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            query: {
              page,
              pageSize,
              category: selectedCategory,
              color: selectedColor,
              size: selectedSize,
              search: searchQuery,
              sort: sortBy,
              inStockOnly,
            },
            dataset: {
              products: stateRef.current.products,
              categories: stateRef.current.categories,
            },
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { result: ShopCatalogPageResult };
        if (!active || !json?.result) return;
        setResult(json.result);
        if (json.result.page !== page) {
          setPage(json.result.page);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      } finally {
        if (active) setLoading(false);
      }
    }

    // Small debounce only when typing search after initial load
    const shouldDebounce = hasMountedRef.current && searchQuery.trim().length > 0;
    hasMountedRef.current = true;
    const timer = shouldDebounce ? setTimeout(fetchServerCatalogPage, 160) : null;
    if (!shouldDebounce) {
      fetchServerCatalogPage();
    }

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
      controller.abort();
    };
  }, [
    hydrated,
    page,
    pageSize,
    selectedCategory,
    selectedColor,
    selectedSize,
    searchQuery,
    sortBy,
    inStockOnly,
    catalogFingerprint,
  ]);

  const activeCategory = result.activeCategory;
  const storeName = state.settings.storeName || 'ecoblueher';
  const storefrontDesign = useMemo(
    () => resolveSectionDesign(null, state.settings.storefrontTheme),
    [state.settings.storefrontTheme]
  );
  const activeSeo = useMemo(
    () => (activeCategory ? resolveCategorySeoMetadata(activeCategory, storeName) : null),
    [activeCategory, storeName]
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

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedColor !== 'all' ||
    selectedSize !== 'all' ||
    Boolean(searchQuery.trim()) ||
    inStockOnly;

  const resetAllFilters = () => {
    setSelectedCategory('all');
    setSelectedColor('all');
    setSelectedSize('all');
    setSearchQuery('');
    setInStockOnly(false);
    setPage(1);
  };

  const handleGoToPage = (targetPage: number) => {
    const clamped = Math.min(result.totalPages, Math.max(1, targetPage));
    if (clamped === page) return;
    setPage(clamped);
    if (catalogTopRef.current) {
      catalogTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeColorFacet = useMemo(
    () =>
      selectedColor === 'all'
        ? null
        : result.facets.colors.find((c) => c.value === selectedColor) ?? null,
    [result.facets.colors, selectedColor]
  );

  const visiblePages = useMemo(
    () => getVisiblePageNumbers(result.page, result.totalPages),
    [result.page, result.totalPages]
  );

  return (
    <div ref={catalogTopRef} className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-10">
      <BreadcrumbTrail items={result.breadcrumbs} className="mb-6" />

      <div className="pb-8 border-b border-slate-200 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          {activeCategory?.featuredImage?.trim() && (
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
              {activeCategory ? activeCategory.name : 'Collection'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-xl">
              {activeCategory?.description ||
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
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search objects, color, size, SKU..."
              aria-label="Search products"
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md w-full sm:w-64 text-slate-900"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as ShopCatalogSort);
              setPage(1);
            }}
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
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer max-w-full sm:w-60"
          >
            <option value="all">All Categories ({result.categoryOptions.length})</option>
            {result.categoryOptions.map((opt) => (
              <option key={opt.id} value={opt.slug}>
                {opt.pathLabel}
              </option>
            ))}
          </select>

          {result.facets.colors.length > 0 && (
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
                onChange={(e) => {
                  setSelectedColor(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by color"
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer"
              >
                <option value="all">All Colors ({result.facets.colors.length})</option>
                {result.facets.colors.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.value}
                  </option>
                ))}
              </select>
            </div>
          )}

          {result.facets.sizes.length > 0 && (
            <select
              value={selectedSize}
              onChange={(e) => {
                setSelectedSize(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by size"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer"
            >
              <option value="all">All Sizes ({result.facets.sizes.length})</option>
              {result.facets.sizes.map((s) => (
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

        <div className="flex items-center gap-4 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-teal-800"
            />
            In stock only
          </label>
        </div>
      </div>

      {/* Direct Sub-Categories Strip when browsing a parent category */}
      {result.childSubcategories.length > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="text-slate-500 font-medium">Sub-categories:</span>
          {result.childSubcategories.map((sub) => (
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

      {/* Results Summary Strip */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <p data-testid="shop-results-summary" className="tabular-nums">
          {result.totalItems === 0 ? (
            '0 products found'
          ) : (
            <>
              Showing{' '}
              <span className="font-semibold text-slate-800">
                {result.startIndex}–{result.endIndex}
              </span>{' '}
              of <span className="font-semibold text-slate-800">{result.totalItems}</span>{' '}
              {result.totalItems === 1 ? 'product' : 'products'}
              {result.totalPages > 1 && (
                <span className="ml-2 text-slate-400">
                  · Page {result.page} of {result.totalPages}
                </span>
              )}
            </>
          )}
        </p>

        <div className="flex items-center gap-3">
          {loading && (
            <span className="inline-flex items-center gap-1.5 text-teal-800 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Updating...
            </span>
          )}
          <label className="inline-flex items-center gap-2">
            <span>Show</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Products per page"
              data-testid="shop-page-size-select"
              className="px-2 py-1 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-800 cursor-pointer"
            >
              {SHOP_PAGE_SIZE_OPTIONS.map((sizeOpt) => (
                <option key={sizeOpt} value={sizeOpt}>
                  {sizeOpt} / page
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Product Grid */}
      {result.items.length === 0 ? (
        <div className="mt-10 text-center py-16 border border-slate-200 rounded-lg bg-white">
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
        <div
          data-testid="shop-product-grid"
          className={`mt-5 grid ${getGridColsClass(storefrontDesign.columns)} transition-opacity ${
            loading ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {result.items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              designOverride={storefrontDesign}
            />
          ))}
        </div>
      )}

      {/* Server-Side Pagination Controls */}
      {result.totalItems > 0 && (
        <nav
          aria-label="Shop pagination"
          data-testid="shop-pagination"
          className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4"
        >
          <p className="text-xs text-slate-500 tabular-nums">
            Showing <span className="font-semibold text-slate-800">{result.startIndex}–{result.endIndex}</span>{' '}
            of <span className="font-semibold text-slate-800">{result.totalItems}</span> products
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleGoToPage(result.page - 1)}
              disabled={!result.hasPrev || loading}
              data-testid="shop-pagination-prev"
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous
            </button>

            <div className="flex items-center gap-1">
              {visiblePages.map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-2 py-2 text-xs text-slate-400 select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => handleGoToPage(entry)}
                    disabled={loading}
                    aria-current={entry === result.page ? 'page' : undefined}
                    data-testid={`shop-page-btn-${entry}`}
                    style={
                      entry === result.page
                        ? {
                            backgroundColor: storefrontDesign.primaryColor,
                            borderColor: storefrontDesign.primaryColor,
                            color: storefrontDesign.primaryTextColor,
                          }
                        : undefined
                    }
                    className={`min-w-9 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      entry === result.page
                        ? 'border'
                        : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    {entry}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => handleGoToPage(result.page + 1)}
              disabled={!result.hasNext || loading}
              data-testid="shop-pagination-next"
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
