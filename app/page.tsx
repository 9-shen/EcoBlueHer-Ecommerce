'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { StorefrontShell } from '@/components/StorefrontShell';
import { ProductCard } from '@/components/ProductCard';
import { SafeImage } from '@/components/SafeImage';
import { CategoriesCarouselSection } from '@/components/storefront/CategoriesCarouselSection';
import { CategoryShowcaseSection } from '@/components/storefront/CategoryShowcaseSection';
import { FlashSalesSection } from '@/components/storefront/FlashSalesSection';
import { useApp } from '@/lib/store';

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
          const items = publishedProducts.slice(0, block.itemCount || 6);
          return (
            <section
              key={block.id}
              data-testid={`homepage-section-${block.id}`}
              className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-14"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
                    {block.title}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 max-w-xl">{block.subtitle}</p>
                </div>
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 hover:text-teal-950 whitespace-nowrap shrink-0"
                >
                  View all objects
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 lg:gap-7">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </section>
          );
        }

        if (block.type === 'craft_story') {
          const activeLevels = state.mlmLevels.filter((l) => l.active);
          return (
            <section
              key={block.id}
              className="max-w-[1536px] mx-auto px-5 sm:px-8 lg:px-12 py-16 border-t border-slate-200"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5">
                  <h2
                    style={{ textWrap: 'balance' }}
                    className="font-display text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight"
                  >
                    {block.title}
                  </h2>
                  <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
                    Every piece is fabricated in numbered studio editions and ships nationwide with
                    Cash on Delivery, Bank Wire, YouCan Pay, or PayPal. Registered customers can
                    also activate their affiliate tracking links and build a transparent multi-level
                    referral network.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-4">
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 rounded-md transition-colors whitespace-nowrap"
                    >
                      Join Referral Program
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/about"
                      className="text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 whitespace-nowrap"
                    >
                      Read our studio story
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div className="bg-white border border-slate-200 rounded-lg p-6">
                    <p className="text-xs text-slate-500">Affiliate Commission</p>
                    <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      {state.settings.affiliateDefaultRate}%
                    </p>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      Default direct referral commission with {state.settings.affiliateCookieDays}
                      -day first-party cookie attribution.
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-6">
                    <p className="text-xs text-slate-500">Multi-Level Tiers</p>
                    <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      {activeLevels.map((l) => `${l.value}${l.type === 'percentage' ? '%' : ''}`).join(' / ')}
                    </p>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      {activeLevels.length}-level referral structure paid exclusively on verified
                      product orders.
                    </p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-6">
                    <p className="text-xs text-slate-500">Nationwide Delivery</p>
                    <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                      24–48h
                    </p>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">
                      Complimentary delivery on orders over {state.settings.freeShippingThreshold}{' '}
                      MAD across Morocco.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          );
        }

        return null;
      })}
    </StorefrontShell>
  );
}
