'use client';

import React, { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, FolderTree, Layers, Search } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { StorefrontShell } from '@/components/StorefrontShell';
import { BreadcrumbTrail } from '@/components/storefront/BreadcrumbTrail';
import {
  buildCategoriesPageBreadcrumbs,
  formatCategoryPathLabel,
  getCategoryAncestryChain,
  getCategoryDescendantIds,
  getDirectSubcategories,
} from '@/lib/category-breadcrumbs';
import { resolveCategorySeoMetadata } from '@/lib/category-seo';
import { resolveCategoryFeaturedImage } from '@/lib/homepage-sections';
import { isDefaultCategory } from '@/lib/product-media';
import { SEED_CATEGORIES, SEED_PRODUCTS } from '@/lib/seed';
import { useApp } from '@/lib/store';

const emptySubscribe = () => () => {};

function CategoriesContent() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get('category');
  const { state, hydrated } = useApp();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const ready = isClient && hydrated;

  const [search, setSearch] = useState('');

  const displayCategories = ready ? state.categories : SEED_CATEGORIES;
  const displayProducts = ready ? state.products : SEED_PRODUCTS;

  const activeCategory = useMemo(() => {
    if (!ready || !categoryParam) return null;
    return (
      displayCategories.find(
        (c) => c.visible && (c.slug === categoryParam || c.id === categoryParam)
      ) ?? null
    );
  }, [ready, categoryParam, displayCategories]);

  const breadcrumbs = useMemo(
    () => buildCategoriesPageBreadcrumbs(displayCategories, activeCategory),
    [displayCategories, activeCategory]
  );

  const parentCategory = useMemo(() => {
    if (!activeCategory?.parentId) return null;
    return displayCategories.find((c) => c.id === activeCategory.parentId) ?? null;
  }, [activeCategory, displayCategories]);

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

  const publishedProducts = useMemo(
    () => displayProducts.filter((p) => p.status === 'published'),
    [displayProducts]
  );

  const activeCategoryProductCount = useMemo(() => {
    if (!activeCategory) return 0;
    const validIds = new Set(getCategoryDescendantIds(displayCategories, activeCategory.id));
    return publishedProducts.filter((p) => p.categoryIds.some((cid) => validIds.has(cid))).length;
  }, [activeCategory, displayCategories, publishedProducts]);

  const categoryCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseList = activeCategory
      ? getDirectSubcategories(displayCategories, activeCategory.id)
      : displayCategories
          .filter((c) => c.visible && !isDefaultCategory(c))
          .sort((a, b) => a.sortOrder - b.sortOrder);

    return baseList
      .filter((c) => {
        if (!q) return true;
        const pathLabel = formatCategoryPathLabel(displayCategories, c).toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          pathLabel.includes(q)
        );
      })
      .map((category) => {
        const descendantIds = getCategoryDescendantIds(displayCategories, category.id);
        const validIds = new Set(descendantIds);
        const matchedProducts = publishedProducts.filter((p) =>
          p.categoryIds.some((cid) => validIds.has(cid))
        );
        const directSubCount = getDirectSubcategories(displayCategories, category.id).length;
        const ancestry = getCategoryAncestryChain(displayCategories, category.id);
        const parentPath =
          ancestry.length > 1
            ? ancestry
                .slice(0, -1)
                .map((c) => c.name)
                .join(' › ')
            : null;

        return {
          category,
          productCount: matchedProducts.length,
          directSubCount,
          parentPath,
          previewImage: resolveCategoryFeaturedImage(category, matchedProducts),
        };
      });
  }, [displayCategories, publishedProducts, activeCategory, search]);

  return (
    <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-10">
      <BreadcrumbTrail items={breadcrumbs} className="mb-6" />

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
            <p className="text-xs font-medium text-teal-800">
              {activeCategory ? 'Category Hierarchy' : 'Storefront Directory'}
            </p>
            <h1 className="mt-1 font-display text-3xl sm:text-4xl font-medium text-slate-900 tracking-tight truncate">
              {activeCategory ? activeCategory.name : 'All Categories'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 max-w-xl">
              {activeCategory?.description ||
                'Explore every ecoblueher product line, sub-category hierarchy, and curated pack.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full md:w-auto">
          {activeCategory && (
            <Link
              href={`/shop?category=${encodeURIComponent(activeCategory.slug)}`}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Shop {activeCategory.name} ({activeCategoryProductCount})
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeCategory ? 'Filter sub-categories...' : 'Search categories...'}
              aria-label="Search categories"
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md w-full text-slate-900"
            />
          </div>
        </div>
      </div>

      <p className="mt-6 text-xs text-slate-500 font-mono tabular-nums">
        {activeCategory
          ? `Showing ${categoryCards.length} direct ${
              categoryCards.length === 1 ? 'sub-category' : 'sub-categories'
            } under ${activeCategory.name}`
          : `Showing ${categoryCards.length} ${
              categoryCards.length === 1 ? 'category' : 'categories'
            }`}
      </p>

      {categoryCards.length === 0 ? (
        <div className="mt-6 py-16 px-6 text-center bg-white border border-slate-200 rounded-lg">
          {search.trim() ? (
            <>
              <p className="text-base font-medium text-slate-900">
                No categories match &ldquo;{search}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearch('')}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md cursor-pointer"
              >
                Reset search
              </button>
            </>
          ) : activeCategory ? (
            <>
              <p className="text-base font-medium text-slate-900">
                No further sub-categories under {activeCategory.name}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Browse the {activeCategoryProductCount}{' '}
                {activeCategoryProductCount === 1 ? 'product' : 'products'} available in this
                collection or step up one level.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/shop?category=${encodeURIComponent(activeCategory.slug)}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md"
                >
                  View {activeCategory.name} in Shop
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href={
                    parentCategory
                      ? `/categories?category=${encodeURIComponent(parentCategory.slug)}`
                      : '/categories'
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:border-slate-400 rounded-md"
                >
                  Back to {parentCategory ? parentCategory.name : 'All Categories'}
                </Link>
              </div>
            </>
          ) : (
            <p className="text-base font-medium text-slate-900">No categories available yet.</p>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5 gap-6">
          {categoryCards.map(
            ({ category, productCount, directSubCount, parentPath, previewImage }, idx) => (
              <div
                key={category.id}
                className="group bg-white border border-slate-200/90 rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-700/60 hover:shadow-md"
              >
                <Link
                  href={`/shop?category=${encodeURIComponent(category.slug)}`}
                  className="block"
                >
                  {previewImage ? (
                    <div className="relative aspect-[16/10] w-full bg-slate-100 overflow-hidden">
                      <SafeImage
                        src={previewImage}
                        alt={category.name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[16/10] w-full bg-gradient-to-br from-slate-50 via-slate-100/80 to-teal-50/40 px-4 py-4 flex flex-col justify-between border-b border-slate-100">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="font-mono tabular-nums text-[11px]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <Layers className="w-4 h-4 text-teal-800/60" />
                      </div>
                      <p className="font-display text-2xl font-medium text-slate-700/85 tracking-tight">
                        {category.name
                          .split(/[\s&-]+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w) => w[0]?.toUpperCase() ?? '')
                          .join('')}
                      </p>
                    </div>
                  )}
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    {parentPath && !activeCategory && (
                      <p className="text-[11px] font-medium text-teal-800/90 truncate mb-1">
                        {parentPath}
                      </p>
                    )}
                    <Link
                      href={`/shop?category=${encodeURIComponent(category.slug)}`}
                      className="text-sm font-semibold text-slate-900 group-hover:text-teal-800 transition-colors block"
                    >
                      {category.name}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2 leading-relaxed">
                      {category.description || `Browse all items in ${category.name}.`}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-2">
                    {directSubCount > 0 && (
                      <Link
                        href={`/categories?category=${encodeURIComponent(category.slug)}`}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-teal-800 transition-colors"
                      >
                        <FolderTree className="w-3.5 h-3.5 text-teal-800/80" />
                        <span>
                          {directSubCount}{' '}
                          {directSubCount === 1 ? 'sub-category' : 'sub-categories'}
                        </span>
                      </Link>
                    )}
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums">
                        {productCount} {productCount === 1 ? 'product' : 'products'}
                      </span>
                      <Link
                        href={`/shop?category=${encodeURIComponent(category.slug)}`}
                        className="inline-flex items-center gap-1 font-medium text-teal-800 hover:text-teal-950"
                      >
                        Browse
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

export default function AllCategoriesPage() {
  return (
    <StorefrontShell>
      <Suspense
        fallback={
          <div className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-16 text-sm text-slate-500">
            Loading categories...
          </div>
        }
      >
        <CategoriesContent />
      </Suspense>
    </StorefrontShell>
  );
}
