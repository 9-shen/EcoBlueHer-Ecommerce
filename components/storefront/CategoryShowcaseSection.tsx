'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SafeImage } from '@/components/SafeImage';
import { ProductCollectionLayout } from '@/components/storefront/ProductCollectionLayout';
import { getCategorySectionProducts } from '@/lib/homepage-sections';
import { useApp } from '@/lib/store';
import { resolveSectionDesign } from '@/lib/storefront-theme';
import type { HomepageBlock } from '@/lib/types';

interface CategoryShowcaseSectionProps {
  block: HomepageBlock;
}

export function CategoryShowcaseSection({ block }: CategoryShowcaseSectionProps) {
  const { state } = useApp();

  const { category, products } = useMemo(
    () => getCategorySectionProducts(state.products, state.categories, block),
    [state.products, state.categories, block]
  );

  const design = useMemo(
    () => resolveSectionDesign(block, state.settings.storefrontTheme),
    [block, state.settings.storefrontTheme]
  );

  const heading = block.title.trim() || category?.name || 'Category Collection';
  const subtitle = block.subtitle.trim() || category?.description || '';
  const ctaHref = category
    ? `/shop?category=${encodeURIComponent(category.slug)}`
    : block.ctaHref || '/shop';
  const ctaLabel =
    block.ctaLabel?.trim() || (category ? `Explore ${category.name}` : 'View collection');

  const hasCustomSurface = design.sectionBackgroundColor !== 'transparent';

  return (
    <section
      data-testid={`homepage-section-${block.id}`}
      className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-8 sm:py-10"
    >
      <div
        style={
          hasCustomSurface
            ? { backgroundColor: design.sectionBackgroundColor }
            : undefined
        }
        className={
          hasCustomSurface
            ? 'rounded-2xl border border-slate-200/80 p-5 sm:p-7'
            : ''
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200/90">
          <div className="flex items-center gap-4 min-w-0">
            {category?.featuredImage?.trim() && (
              <div className="w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                <SafeImage
                  src={category.featuredImage.trim()}
                  alt={category.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0">
              {category && (
                <p
                  className="text-xs font-semibold tracking-tight"
                  style={{ color: design.primaryColor }}
                >
                  {category.name}
                </p>
              )}
              <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
                {heading}
              </h2>
              {subtitle && (
                <p className="mt-1 text-sm text-slate-600 max-w-xl">{subtitle}</p>
              )}
            </div>
          </div>

          <Link
            href={ctaHref}
            style={{ color: design.primaryColor }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
          >
            {ctaLabel}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="mt-6 py-10 px-6 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900">
                No published products in {category?.name ?? 'this category'} yet.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Assign products to this category in Admin Products or switch this section&rsquo;s
                category in Admin CMS.
              </p>
            </div>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 border border-slate-200 hover:border-emerald-700 rounded-md whitespace-nowrap shrink-0"
            >
              Browse full catalog
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <ProductCollectionLayout
            products={products}
            design={design}
            sectionLabel={heading}
            testId={`section-collection-${block.id}`}
          />
        )}
      </div>
    </section>
  );
}
