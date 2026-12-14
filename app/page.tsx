'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { SafeImage } from '@/components/SafeImage';
import { CategoriesCarouselSection } from '@/components/storefront/CategoriesCarouselSection';
import { CategoryShowcaseSection } from '@/components/storefront/CategoryShowcaseSection';
import { FlashSalesSection } from '@/components/storefront/FlashSalesSection';
import { ProductCollectionLayout } from '@/components/storefront/ProductCollectionLayout';
import { useApp } from '@/lib/store';
import { resolveSectionDesign } from '@/lib/storefront-theme';

export default function HomePage() {
  const { state } = useApp();
  const [slideIdx, setSlideIdx] = useState(0);

  const activeSlides = state.slides
    .filter((s) => s.active)
    .sort((a, b) => a.order - b.order);
  const currentSlide = activeSlides[slideIdx % Math.max(1, activeSlides.length)] ?? activeSlides[0];

  const activeBlocks = [...state.homepageBlocks]
    .filter((b) => b.active)
    .sort((a, b) => a.order - b.order);

  const publishedProducts = state.products.filter((p) => p.status === 'published');

  return (
    <StorefrontShell>
      {activeBlocks.map((block) => {
        if (block.type === 'hero_slider' && currentSlide) {
          return (
            <section
              key={block.id}
              data-testid={`homepage-section-${block.id}`}
              className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 pt-7 pb-6"
            >
              <div className="relative rounded-xl overflow-hidden bg-slate-900 h-[440px] sm:h-[520px] lg:h-[580px] w-full">
                <SafeImage
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/10" />

                <div className="absolute inset-0 p-6 sm:p-10 lg:p-14 flex flex-col justify-end">
                  <div className="max-w-2xl">
                    <h1
                      style={{ textWrap: 'balance' }}
                      className="font-display text-3xl sm:text-5xl font-medium text-white tracking-tight leading-[1.1]"
                    >
                      {currentSlide.title}
                    </h1>
                    <p className="mt-4 text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
                      {currentSlide.subtitle}
                    </p>
                    <div className="mt-6 flex flex-wrap items-center gap-4">
                      <Link
                        href={currentSlide.buttonLink}
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-950 bg-white hover:bg-teal-50 rounded-md transition-colors whitespace-nowrap"
                      >
                        {currentSlide.buttonText}
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        href="/account/affiliate"
                        className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-white/90 hover:text-white underline underline-offset-4 whitespace-nowrap"
                      >
                        Join Partner Program
                      </Link>
                    </div>
                  </div>

                  {activeSlides.length > 1 && (
                    <div className="absolute bottom-6 right-6 sm:bottom-10 sm:right-10 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSlideIdx((i) => (i - 1 + activeSlides.length) % activeSlides.length)
                        }
                        aria-label="Previous slide"
                        className="p-2 rounded-md bg-white/15 hover:bg-white/25 text-white backdrop-blur cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-mono tabular-nums text-white/90 px-1.5">
                        {(slideIdx % activeSlides.length) + 1} / {activeSlides.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSlideIdx((i) => (i + 1) % activeSlides.length)}
                        aria-label="Next slide"
                        className="p-2 rounded-md bg-white/15 hover:bg-white/25 text-white backdrop-blur cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          );
        }

        if (block.type === 'categories_carousel') {
          return <CategoriesCarouselSection key={block.id} block={block} />;
        }

        if (block.type === 'flash_sales') {
          return <FlashSalesSection key={block.id} block={block} />;
        }

        if (block.type === 'category_showcase') {
          return <CategoryShowcaseSection key={block.id} block={block} />;
        }

        if (block.type === 'featured_products') {
          const items = publishedProducts.slice(0, block.itemCount || 8);
          const design = resolveSectionDesign(block, state.settings.storefrontTheme);
          const hasCustomSurface = design.sectionBackgroundColor !== 'transparent';
          return (
            <section
              key={block.id}
              data-testid={`homepage-section-${block.id}`}
              className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-10"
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
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
                      {block.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600 max-w-xl">{block.subtitle}</p>
                  </div>
                  <Link
                    href="/shop"
                    style={{ color: design.primaryColor }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold hover:opacity-80 whitespace-nowrap shrink-0"
                  >
                    {block.ctaLabel || 'View all objects'}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <ProductCollectionLayout
                  products={items}
                  design={design}
                  sectionLabel={block.title}
                  testId={`section-collection-${block.id}`}
                />
              </div>
            </section>
          );
        }

        return null;
      })}
    </StorefrontShell>
  );
}
