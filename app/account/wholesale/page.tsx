'use client';

import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, Search, X } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { WholesaleCartAside } from '@/components/account/WholesaleCartAside';
import { WholesaleCategoriesCarousel } from '@/components/account/WholesaleCategoriesCarousel';
import { formatMoney, getEffectiveProductPrice } from '@/lib/commission-engine';
import {
  formatVariationLabel,
  getEffectiveVariationPrice,
  getProductTotalStock,
  getProductType,
} from '@/lib/product-variants';
import { useApp } from '@/lib/store';
import {
  DEFAULT_WHOLESALE_MIN_ORDER_QTY,
  evaluateWholesaleCart,
  filterWholesaleProducts,
  getWholesaleCarouselCategories,
  getWholesaleCategoryDirectory,
  getWholesalePriceSummary,
  getWholesaleUnitPrice,
  isWholesaleEligibleProduct,
  paginateWholesaleProducts,
  WHOLESALE_CAROUSEL_MAX,
  WHOLESALE_PAGE_SIZE,
} from '@/lib/wholesale-pricing';

export default function CustomerWholesalePage() {
  const {
    state,
    currency,
    wholesaleCart,
    addToWholesaleCart,
    updateWholesaleCartQty,
  } = useApp();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedVariationByProduct, setSelectedVariationByProduct] = useState<
    Record<string, string>
  >({});
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const allWholesaleProducts = useMemo(
    () => state.products.filter((p) => isWholesaleEligibleProduct(p)),
    [state.products]
  );

  const allCategoryItems = useMemo(
    () => getWholesaleCategoryDirectory(state.categories, allWholesaleProducts),
    [state.categories, allWholesaleProducts]
  );

  const carouselCategoryItems = useMemo(
    () =>
      getWholesaleCarouselCategories(
        state.categories,
        allWholesaleProducts,
        WHOLESALE_CAROUSEL_MAX
      ),
    [state.categories, allWholesaleProducts]
  );

  const filteredProducts = useMemo(
    () =>
      filterWholesaleProducts(allWholesaleProducts, state.categories, {
        categoryId: selectedCategoryId,
        search,
      }),
    [allWholesaleProducts, state.categories, selectedCategoryId, search]
  );

  const searchSuggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return { categories: [], products: [] };
    const matchedCategories = allCategoryItems
      .filter(
        ({ category }) =>
          category.name.toLowerCase().includes(q) || category.slug.toLowerCase().includes(q)
      )
      .slice(0, 3);
    const matchedProducts = filterWholesaleProducts(allWholesaleProducts, state.categories, {
      search: q,
    }).slice(0, 4);
    return { categories: matchedCategories, products: matchedProducts };
  }, [search, allCategoryItems, allWholesaleProducts, state.categories]);

  const pagination = useMemo(
    () => paginateWholesaleProducts(filteredProducts, currentPage, WHOLESALE_PAGE_SIZE),
    [filteredProducts, currentPage]
  );

  const minWholesaleQty = Math.max(
    1,
    Math.floor(state.settings.wholesaleMinOrderQty || DEFAULT_WHOLESALE_MIN_ORDER_QTY)
  );

  const cartSummary = useMemo(
    () =>
      evaluateWholesaleCart(
        wholesaleCart,
        state.products,
        minWholesaleQty
      ),
    [wholesaleCart, state.products, minWholesaleQty]
  );

  const categoryNameById = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c.name])),
    [state.categories]
  );

  const getCartQtyFor = (productId: string, variationId?: string) => {
    const found = wholesaleCart.find(
      (i) => i.productId === productId && (i.variationId ?? '') === (variationId ?? '')
    );
    return found?.quantity ?? 0;
  };

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    setSearchFocused(false);
    searchInputRef.current?.blur();
  };

  const handleClearSearch = () => {
    setSearch('');
    setCurrentPage(1);
    searchInputRef.current?.focus();
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showSuggestionsDropdown =
    searchFocused &&
    search.trim().length > 0 &&
    (searchSuggestions.categories.length > 0 || searchSuggestions.products.length > 0);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200/80">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-[28px] font-medium tracking-tight text-slate-900">
            Wholesale Catalog
          </h1>
          <p className="text-sm text-slate-600">
            Partner-only trade pricing across all categories. Mix any{' '}
            <span className="font-semibold text-slate-900" data-testid="wholesale-catalog-min-qty">
              {minWholesaleQty}+ {minWholesaleQty === 1 ? 'product' : 'products'}
            </span>{' '}
            in total to unlock single-page checkout.
          </p>
        </div>
        <p className="text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
          {allWholesaleProducts.length} wholesale products · {WHOLESALE_PAGE_SIZE} per page
        </p>
      </header>

      {/* Main Split: Modern 6-Per-Page Catalog + Sticky Aside Shopping Cart */}
      <div className="flex flex-col xl:flex-row gap-6 items-start">
        {/* Left Catalog Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Interactive Searchable Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form
              role="search"
              onSubmit={handleSearchSubmit}
              className="relative flex-1 max-w-lg"
            >
              <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden focus-within:border-teal-700 transition-colors">
                <Search className="w-4 h-4 text-slate-400 ml-3.5 shrink-0 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search wholesale products, SKU, or category..."
                  aria-label="Search wholesale products"
                  className="flex-1 min-w-0 px-3 py-2.5 text-sm text-slate-900 bg-transparent focus:outline-none"
                />
                {search.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search query"
                    className="p-2 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Search
                </button>
              </div>

              {/* Live Instant Search Suggestions */}
              {showSuggestionsDropdown && (
                <div
                  role="listbox"
                  aria-label="Wholesale search suggestions"
                  className="absolute left-0 right-0 top-full mt-1.5 z-20 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden divide-y divide-slate-100"
                >
                  {searchSuggestions.categories.length > 0 && (
                    <div className="p-2 space-y-1">
                      <p className="px-2 pt-0.5 text-[11px] font-medium text-slate-400">
                        Matching Categories
                      </p>
                      {searchSuggestions.categories.map(({ category, productCount }) => (
                        <button
                          key={category.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelectCategory(category.id);
                            setSearch('');
                            setSearchFocused(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-slate-800 hover:bg-slate-50 rounded-lg cursor-pointer text-left"
                        >
                          <span className="font-medium truncate">{category.name}</span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                            {productCount} {productCount === 1 ? 'item' : 'items'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchSuggestions.products.length > 0 && (
                    <div className="p-2 space-y-1">
                      <p className="px-2 pt-0.5 text-[11px] font-medium text-slate-400">
                        Matching Wholesale Products
                      </p>
                      {searchSuggestions.products.map((product) => {
                        const unitWs = getWholesaleUnitPrice(product) ?? 0;
                        return (
                          <button
                            key={product.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleSearchChange(product.title);
                              setSearchFocused(false);
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-1.5 text-xs text-slate-800 hover:bg-slate-50 rounded-lg cursor-pointer text-left"
                          >
                            <div className="w-8 h-8 rounded-md overflow-hidden bg-slate-100 shrink-0">
                              <SafeImage
                                src={product.featuredImage}
                                alt={product.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-slate-900 truncate">{product.title}</p>
                              <p className="text-[11px] font-mono text-slate-400">{product.sku}</p>
                            </div>
                            <span className="font-mono tabular-nums font-semibold text-teal-800 shrink-0">
                              {formatMoney(unitWs, currency)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </form>

            <div className="flex items-center gap-2.5 text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {search.trim().length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="font-sans text-teal-800 hover:underline cursor-pointer"
                >
                  Clear &ldquo;{search.trim()}&rdquo;
                </button>
              )}
              <span>
                {pagination.totalItems === 0
                  ? '0 products'
                  : `Showing ${pagination.startIndex}–${pagination.endIndex} of ${pagination.totalItems}`}
              </span>
            </div>
          </div>

          {/* Categories Carousel (Shows 5, Scrolls up to 10 + View All Categories) */}
          <WholesaleCategoriesCarousel
            carouselItems={carouselCategoryItems}
            allCategoryItems={allCategoryItems}
            totalWholesaleCount={allWholesaleProducts.length}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={handleSelectCategory}
          />

          {/* 6-Per-Page Modern Product Grid */}
          {pagination.items.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                No wholesale products match this filter
              </p>
              <p className="text-xs text-slate-500">
                Try switching categories or clearing your search query.
              </p>
              {(selectedCategoryId !== 'all' || search.trim().length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelectCategory('all');
                    handleSearchChange('');
                  }}
                  className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div
                data-testid="wholesale-product-grid"
                className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-5"
              >
                {pagination.items.map((product) => {
                  const isVariable =
                    getProductType(product) === 'variable' &&
                    (product.variations?.length ?? 0) > 0;
                  const enabledVars = (product.variations ?? []).filter((v) => v.enabled);
                  const activeVarId = isVariable
                    ? selectedVariationByProduct[product.id] ??
                      enabledVars.find((v) => v.stockQty > 0)?.id ??
                      enabledVars[0]?.id
                    : undefined;
                  const activeVar = isVariable
                    ? enabledVars.find((v) => v.id === activeVarId)
                    : undefined;

                  const wsPrice = getWholesaleUnitPrice(product, activeVar?.id) ?? 0;
                  const retailPrice = activeVar
                    ? getEffectiveVariationPrice(activeVar)
                    : getEffectiveProductPrice(product);
                  const wsSummary = getWholesalePriceSummary(product);
                  const savingsPct =
                    retailPrice > wsPrice
                      ? Math.round(((retailPrice - wsPrice) / retailPrice) * 100)
                      : wsSummary?.savingsPercent ?? 0;
                  const stock = activeVar ? activeVar.stockQty : getProductTotalStock(product);
                  const inCartQty = getCartQtyFor(product.id, activeVar?.id);
                  const catName =
                    product.categoryIds
                      .map((id) => categoryNameById.get(id))
                      .filter(Boolean)[0] ?? 'Catalog';

                  return (
                    <article
                      key={product.id}
                      data-testid="wholesale-product-card"
                      className={`group bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 ${
                        inCartQty > 0
                          ? 'border-teal-700/70 ring-1 ring-teal-700/15'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div>
                        {/* Visual-First Gallery Frame */}
                        <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                          <SafeImage
                            src={activeVar?.image || product.featuredImage}
                            alt={product.title}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </div>

                        {/* Product Body */}
                        <div className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="truncate">
                              {catName} ·{' '}
                              <span className="font-mono">{activeVar?.sku || product.sku}</span>
                            </span>
                            <span className="font-mono tabular-nums shrink-0 text-slate-500">
                              {stock > 0 ? `${stock} in stock` : 'Out of stock'}
                            </span>
                          </div>

                          <h2 className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-1">
                            {product.title}
                          </h2>

                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 pt-0.5">
                            <span className="font-mono tabular-nums text-lg font-semibold text-teal-800">
                              {formatMoney(wsPrice, currency)}
                            </span>
                            {retailPrice > wsPrice && (
                              <span className="font-mono tabular-nums text-xs text-slate-400 line-through">
                                {formatMoney(retailPrice, currency)}
                              </span>
                            )}
                            {savingsPct > 0 && (
                              <span className="text-xs font-mono tabular-nums font-medium text-teal-700">
                                Save {savingsPct}%
                              </span>
                            )}
                          </div>

                          {isVariable && enabledVars.length > 0 && (
                            <div className="pt-1">
                              <label htmlFor={`ws-var-${product.id}`} className="sr-only">
                                Select variation for {product.title}
                              </label>
                              <select
                                id={`ws-var-${product.id}`}
                                value={activeVar?.id ?? ''}
                                onChange={(e) =>
                                  setSelectedVariationByProduct((prev) => ({
                                    ...prev,
                                    [product.id]: e.target.value,
                                  }))
                                }
                                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50/60 text-slate-800 focus:outline-none focus:border-teal-700 cursor-pointer"
                              >
                                {enabledVars.map((v) => {
                                  const vWs = getWholesaleUnitPrice(product, v.id) ?? wsPrice;
                                  return (
                                    <option key={v.id} value={v.id} disabled={v.stockQty <= 0}>
                                      {formatVariationLabel(v.attributes)} —{' '}
                                      {formatMoney(vWs, currency)} (
                                      {v.stockQty > 0 ? `${v.stockQty} left` : 'Out of stock'})
                                    </option>
                                  );
                                })}
                              </select>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                        {inCartQty > 0 ? (
                          <>
                            <div className="inline-flex items-center border border-teal-200 bg-teal-50/40 rounded-lg">
                              <button
                                type="button"
                                aria-label={`Decrease quantity for ${product.title}`}
                                onClick={() =>
                                  updateWholesaleCartQty(product.id, inCartQty - 1, activeVar?.id)
                                }
                                className="px-2.5 py-2 text-slate-700 hover:text-slate-900 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-mono tabular-nums font-semibold text-slate-900">
                                {inCartQty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity for ${product.title}`}
                                disabled={inCartQty >= stock}
                                onClick={() =>
                                  updateWholesaleCartQty(
                                    product.id,
                                    Math.min(stock, inCartQty + 1),
                                    activeVar?.id
                                  )
                                }
                                className="px-2.5 py-2 text-slate-700 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="text-xs font-mono tabular-nums font-semibold text-teal-800 whitespace-nowrap">
                              {formatMoney(wsPrice * inCartQty, currency)} in cart
                            </span>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={stock <= 0}
                              onClick={() => addToWholesaleCart(product.id, 1, activeVar?.id)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add 1 Unit
                            </button>
                            <button
                              type="button"
                              disabled={stock < minWholesaleQty}
                              onClick={() =>
                                addToWholesaleCart(
                                  product.id,
                                  minWholesaleQty,
                                  activeVar?.id
                                )
                              }
                              title={`Quick add ${minWholesaleQty} units`}
                              className="px-3.5 py-2.5 text-xs font-semibold text-teal-800 border border-teal-200 bg-teal-50/40 hover:bg-teal-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              +{minWholesaleQty} Pack
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination Controls */}
              {pagination.totalPages > 1 && (
                <nav
                  aria-label="Wholesale catalog pagination"
                  className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200/80"
                >
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    Page {pagination.currentPage} of {pagination.totalPages} · Showing{' '}
                    {pagination.startIndex}–{pagination.endIndex} of {pagination.totalItems}
                  </p>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!pagination.hasPrev}
                      onClick={() => handlePageChange(pagination.currentPage - 1)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Previous
                    </button>

                    {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map(
                      (pageNum) => {
                        const isActive = pageNum === pagination.currentPage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            aria-label={`Page ${pageNum}`}
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => handlePageChange(pageNum)}
                            className={`min-w-9 h-9 px-2.5 text-xs font-mono tabular-nums font-semibold rounded-lg border transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      }
                    )}

                    <button
                      type="button"
                      disabled={!pagination.hasNext}
                      onClick={() => handlePageChange(pagination.currentPage + 1)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-slate-400 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>

        {/* Right Sticky Wholesale Shopping Cart Aside */}
        <WholesaleCartAside summary={cartSummary} />
      </div>
    </div>
  );
}
